import re
from typing import List, Dict, Tuple, Optional

def parse_bind_zone(zone_text: str, default_origin: str) -> Tuple[List[Dict], List[str]]:
    """
    Parses a BIND zone file and returns a list of record dicts (matching DNSRecordCreate schema)
    and a list of warning/error messages.
    """
    records = []
    errors = []
    
    # Normalize origin to end with a dot
    origin = default_origin
    if not origin.endswith('.'):
        origin += '.'
        
    default_ttl = 300
    last_name = "@"
    
    # 1. Clean and join multi-line parentheses (like SOA)
    # We do a basic parenthesis matching across lines
    lines = zone_text.splitlines()
    cleaned_lines = []
    in_parentheses = False
    temp_line = ""
    
    for line in lines:
        # Strip comments
        # Handle comments that aren't inside quotes (simplified)
        stripped = ""
        in_quotes = False
        for char in line:
            if char == '"':
                in_quotes = not in_quotes
            if char == ';' and not in_quotes:
                break
            stripped += char
        
        stripped = stripped.strip()
        if not stripped:
            continue
            
        if in_parentheses:
            if ')' in stripped:
                parts = stripped.split(')')
                temp_line += " " + parts[0]
                cleaned_lines.append(temp_line.strip())
                temp_line = parts[1]
                in_parentheses = False
            else:
                temp_line += " " + stripped
        else:
            if '(' in stripped:
                parts = stripped.split('(')
                temp_line = parts[0] + " " + parts[1]
                in_parentheses = True
            else:
                cleaned_lines.append(stripped)
    if in_parentheses and temp_line:
        cleaned_lines.append(temp_line.strip())

    # Supported types
    supported_types = {"A", "AAAA", "CNAME", "TXT", "MX", "NS", "PTR", "SRV", "CAA", "SOA"}
    
    # Temp store to group duplicate name/types into a single record set (newline-separated values)
    # Key: (name, type) -> {value: List[str], ttl: int}
    grouped_records: Dict[Tuple[str, str], Dict] = {}

    for line_num, line in enumerate(cleaned_lines, 1):
        tokens = line.split()
        if not tokens:
            continue
            
        first_token = tokens[0].upper()
        
        # Check directives
        if first_token == "$ORIGIN":
            if len(tokens) > 1:
                origin = tokens[1]
                if not origin.endswith('.'):
                    origin += '.'
            continue
        elif first_token == "$TTL":
            if len(tokens) > 1:
                try:
                    default_ttl = int(tokens[1])
                except ValueError:
                    errors.append(f"Line {line_num}: Invalid $TTL value '{tokens[1]}'")
            continue
            
        # Standard record line
        # Syntax: [name] [ttl] [class] <type> <value>
        # e.g., www 3600 IN A 1.2.3.4
        # OR    @ IN MX 10 mail
        
        # Let's find the record type
        type_idx = -1
        record_type = ""
        # Scan candidates from index 0 up to min(5, len(tokens)-2)
        # The type is never the last token (len(tokens)-1) because there must be a value.
        for i in range(min(5, len(tokens) - 1)):
            t_upper = tokens[i].upper()
            if t_upper in supported_types:
                # If we matched at index 0, check if there is a better candidate at index 1, 2, 3, or 4
                if i == 0:
                    has_better = False
                    for j in range(1, min(5, len(tokens) - 1)):
                        if tokens[j].upper() in supported_types:
                            has_better = True
                            break
                    if has_better:
                        continue
                type_idx = i
                record_type = t_upper
                break
                
        if type_idx == -1:
            errors.append(f"Line {line_num}: Could not identify record type in: '{line}'")
            continue
            
        # Parse Name
        name_part = ""
        # If the type index is 0, the name was omitted and we inherit last_name
        if type_idx == 0:
            name_part = last_name
        else:
            name_part = tokens[0]
            # Check if name_part is actually a TTL or class (meaning name was omitted)
            # e.g., "3600 IN A 1.2.3.4"
            if name_part.isdigit() or name_part.upper() == "IN":
                name_part = last_name
            else:
                last_name = name_part
                
        # Resolve full record name
        full_name = name_part
        if full_name == "@":
            full_name = origin
        elif not full_name.endswith("."):
            full_name = f"{full_name}.{origin}"
            
        # Parse TTL and Class
        ttl = default_ttl
        # Look at tokens between name (index 1) and type
        for i in range(1 if type_idx > 0 else 0, type_idx):
            token = tokens[i]
            if token.isdigit():
                ttl = int(token)
            # class is typically "IN", we ignore it
            
        # Parse Value
        # Value is everything after the type index
        value_parts = tokens[type_idx+1:]
        value = " ".join(value_parts)
        
        # Clean up quotes for TXT records if they are outer-only, but in Route53 TXT records
        # usually need outer double quotes.
        # Let's clean up any excessive backslashes if present.
        
        key = (full_name, record_type)
        if key in grouped_records:
            grouped_records[key]["values"].append(value)
            # Use the smallest TTL or overwrite
            grouped_records[key]["ttl"] = min(grouped_records[key]["ttl"], ttl)
        else:
            grouped_records[key] = {
                "name": full_name,
                "type": record_type,
                "values": [value],
                "ttl": ttl
            }
            
    # Convert grouped records to result list
    for key, data in grouped_records.items():
        records.append({
            "name": data["name"],
            "type": data["type"],
            "value": "\n".join(data["values"]),
            "ttl": data["ttl"],
            "routing_policy": "Simple",
            "alias": False
        })
        
    return records, errors

def export_to_bind(zone_name: str, records: List[Dict]) -> str:
    """
    Exports a list of records to a BIND zone file format.
    """
    origin = zone_name
    if not origin.endswith('.'):
        origin += '.'
        
    lines = []
    lines.append(f"$ORIGIN {origin}")
    lines.append("$TTL 300\n")
    
    # Sort records: SOA first, then NS, then others alphabetically
    def sort_key(r):
        rtype = r.get("type", "").upper()
        rname = r.get("name", "")
        if rtype == "SOA":
            return (0, rname)
        elif rtype == "NS":
            return (1, rname)
        else:
            return (2, rname)
            
    sorted_records = sorted(records, key=sort_key)
    
    for r in sorted_records:
        name = r.get("name", "")
        # Shorten name if it ends with origin
        short_name = name
        if name == origin:
            short_name = "@"
        elif name.endswith("." + origin):
            short_name = name[:-len(origin)-1]
            
        rtype = r.get("type", "A")
        ttl = r.get("ttl", 300)
        value = r.get("value", "")
        alias = r.get("alias", False)
        alias_target = r.get("alias_target", "")
        
        if alias:
            # Route 53 Alias is not standard BIND, write as comment and A/AAAA pointing to target
            lines.append(f"; Route53 Alias: {short_name} IN {rtype} ALIAS {alias_target}")
            lines.append(f"{short_name}\t{ttl}\tIN\t{rtype}\t{alias_target}")
            continue
            
        # Parse values (can be multiple values separated by newlines)
        val_lines = value.splitlines()
        for val in val_lines:
            val = val.strip()
            if not val:
                continue
            
            # Format SOA record beautifully
            if rtype == "SOA":
                # Check if SOA value is already formatted, or standard
                # Standard format: ns-123.awsdns-12.org. awsdns-hostmaster.amazon.com. 1 7200 900 1209600 86400
                parts = val.split()
                if len(parts) >= 7:
                    soa_formatted = (
                        f"{short_name}\t{ttl}\tIN\tSOA\t{parts[0]} {parts[1]} (\n"
                        f"\t\t\t\t\t{parts[2]} ; Serial\n"
                        f"\t\t\t\t\t{parts[3]} ; Refresh\n"
                        f"\t\t\t\t\t{parts[4]} ; Retry\n"
                        f"\t\t\t\t\t{parts[5]} ; Expire\n"
                        f"\t\t\t\t\t{parts[6]} ; Minimum TTL\n"
                        f"\t\t\t\t\t)"
                    )
                    lines.append(soa_formatted)
                else:
                    lines.append(f"{short_name}\t{ttl}\tIN\tSOA\t{val}")
            else:
                lines.append(f"{short_name}\t{ttl}\tIN\t{rtype}\t{val}")
                
    return "\n".join(lines)
