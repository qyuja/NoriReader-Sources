import json
from pathlib import Path
import shutil
import subprocess
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from source_protocol.nori_validation import validate_package


class OpenNetworkPolicyTests(unittest.TestCase):
    def package(self):
        return json.loads((ROOT / "docs/nori-source/examples/html.nori.json").read_text())

    def test_allowed_hosts_is_optional_and_not_a_url_whitelist(self):
        for hosts in (None, [], ["books.example.com"]):
            with self.subTest(hosts=hosts):
                package = self.package()
                site = package["sites"][0]
                endpoint = site["network"]["endpoints"]["main"]
                endpoint.pop("allowedHosts", None)
                if hosts is not None:
                    endpoint["allowedHosts"] = hosts
                request = site["operations"]["search"]["plan"]["request"]
                request.pop("path", None)
                request["url"] = "https://mirror.other.example/search"
                validation = validate_package(package)
                self.assertTrue(validation.valid, validation.diagnostics)

    def test_invalid_urls_and_http_without_opt_in_remain_rejected(self):
        for address in ("file:///tmp/book", "https://user:password@mirror.example/", "http://mirror.example/"):
            with self.subTest(address=address):
                package = self.package()
                request = package["sites"][0]["operations"]["search"]["plan"]["request"]
                request.pop("path", None)
                request["url"] = address
                self.assertFalse(validate_package(package).valid)

    @unittest.skipUnless(shutil.which("node"), "Node is required to exercise embedded ES modules")
    def test_distributed_clients_accept_unlisted_image_hosts(self):
        program = r"""
        import fs from 'node:fs';
        const root = process.argv[1];
        const packages = [
          ...JSON.parse(fs.readFileSync(root + '/nori-sources.nori.json')).sources,
          ...JSON.parse(fs.readFileSync(root + '/drafts/nsfw.nori.json')).sources
        ].filter(source => source.modules?.['client.js']);
        const nori = {
          url: {
            parse(value) { const url = new URL(value); return {host:url.hostname,query:[...url.searchParams]}; },
            resolve(value, base) { return new URL(value, base).href; }
          },
          fail(code, message) { throw new Error(code + ': ' + message); }
        };
        const failures = [];
        for (const source of packages) {
          try {
            const moduleURL = 'data:text/javascript;base64,' + Buffer.from(source.modules['client.js']).toString('base64');
            const {createClient} = await import(moduleURL);
            const endpoints = {api:{baseURL:'https://books.example/',allowedHosts:['books.example']},
              images:{baseURL:'https://images.example/',allowedHosts:['images.example']}};
            const client = createClient({settings:{},sessionStatus:{}}, nori, endpoints);
            const external = client.resource('https://unlisted.cdn.example/cover.jpg?size=180');
            if (external.url !== 'https://unlisted.cdn.example/cover.jpg?size=180' || external.endpoint !== 'api')
              throw new Error('External image URL or default endpoint changed');
            if (client.resource('https://images.example/cover.jpg').endpoint !== 'images')
              throw new Error('Declared image endpoint was not preferred');
            const withoutHosts = createClient({settings:{},sessionStatus:{}}, nori,
              {api:{baseURL:'https://books.example/'},images:{baseURL:'https://images.example/'}});
            if (withoutHosts.resource('https://images.example/cover.jpg').endpoint !== 'images')
              throw new Error('baseURL matching failed without allowedHosts');
          } catch (error) { failures.push(source.id + ': ' + error.message); }
        }
        console.log(JSON.stringify({checked:packages.length,failures}));
        """
        result = subprocess.run([shutil.which("node"), "--input-type=module", "-e", program, str(ROOT)],
                                capture_output=True, text=True, timeout=20, check=True)
        output = json.loads(result.stdout)
        self.assertGreater(output["checked"], 0)
        self.assertEqual(output["failures"], [])


if __name__ == "__main__":
    unittest.main()
