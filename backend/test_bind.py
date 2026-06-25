import unittest
from bind_parser import parse_bind_zone, export_to_bind

class TestBINDParser(unittest.TestCase):
    def test_parse_and_export(self):
        zone_text = """
$ORIGIN scaler.com.
$TTL 3600
@   IN  SOA ns-100.awsdns-10.net. awsdns-hostmaster.amazon.com. (
            1          ; Serial
            7200       ; Refresh
            900        ; Retry
            1209600    ; Expire
            86400      ; Minimum TTL
        )
@   IN  NS  ns-100.awsdns-10.net.
@   IN  NS  ns-101.awsdns-11.org.
www 300 IN  A   192.0.2.1
www 300 IN  A   192.0.2.2
api IN  CNAME scaler.com.
txt IN  TXT "google-site-verification=abc"
"""
        records, warnings = parse_bind_zone(zone_text, "scaler.com.")
        self.assertEqual(len(warnings), 0)
        
        # There should be 5 unique record sets in total: SOA, NS (combined), A (combined), CNAME, TXT
        self.assertEqual(len(records), 5)
        
        # Check A record values are correctly grouped and newline-separated
        a_rec = next(r for r in records if r["type"] == "A")
        self.assertEqual(a_rec["name"], "www.scaler.com.")
        self.assertEqual(a_rec["value"], "192.0.2.1\n192.0.2.2")
        self.assertEqual(a_rec["ttl"], 300)
        
        # Check CNAME record
        cname_rec = next(r for r in records if r["type"] == "CNAME")
        self.assertEqual(cname_rec["name"], "api.scaler.com.")
        self.assertEqual(cname_rec["value"], "scaler.com.")
        
        # Check NS records are grouped
        ns_rec = next(r for r in records if r["type"] == "NS")
        self.assertEqual(ns_rec["name"], "scaler.com.")
        self.assertEqual(ns_rec["value"], "ns-100.awsdns-10.net.\nns-101.awsdns-11.org.")
        
        # Check exporter
        exported_bind = export_to_bind("scaler.com.", records)
        self.assertIn("$ORIGIN scaler.com.", exported_bind)
        self.assertIn("www\t300\tIN\tA\t192.0.2.1", exported_bind)
        self.assertIn("www\t300\tIN\tA\t192.0.2.2", exported_bind)
        self.assertIn("api\t3600\tIN\tCNAME\tscaler.com.", exported_bind)

if __name__ == "__main__":
    unittest.main()
