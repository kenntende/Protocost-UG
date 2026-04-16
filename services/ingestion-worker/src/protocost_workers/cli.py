import argparse
import json

from protocost_workers.services.scrape import scrape_vendor_once


def main() -> None:
    parser = argparse.ArgumentParser(description="Run a vendor scrape once.")
    parser.add_argument(
        "--vendor",
        default="bbiri-centre",
        choices=["bbiri-centre", "jumia"],
        help="Vendor slug to scrape",
    )
    parser.add_argument(
        "--url",
        default=None,
        help="Override the vendor start URL (useful for debugging)",
    )
    parser.add_argument(
        "--query",
        default=None,
        help="Optional component search query (example: esp32 sensor)",
    )
    args = parser.parse_args()

    result = scrape_vendor_once(args.vendor, start_url=args.url, query=args.query)
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
