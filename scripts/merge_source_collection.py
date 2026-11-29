#!/usr/bin/env python3
"""Merge a packed multi-site source into a collection without duplicating sites."""

import argparse
import copy
import json
from pathlib import Path
from urllib.parse import urlsplit

from jsonschema import Draft202012Validator

from source_protocol.javascript import JavaScriptAnalysis
from source_protocol.nori_validation import validate_package


ROOT = Path(__file__).resolve().parents[1]


def site_host(site):
    endpoints = site.get("network", {}).get("endpoints", {})
    endpoint = endpoints.get("web") or endpoints.get("api") or next(iter(endpoints.values()), {})
    address = site.get("homepage") or endpoint.get("baseURL", "")
    return (urlsplit(address).hostname or "").lower().removeprefix("www.")


def referenced_modules(value):
    if isinstance(value, dict):
        for key, child in value.items():
            if key == "module" and isinstance(child, str):
                yield child.removeprefix("./")
            else:
                yield from referenced_modules(child)
    elif isinstance(value, list):
        for child in value:
            yield from referenced_modules(child)


def used_modules(source):
    analysis = JavaScriptAnalysis(source["modules"])
    if any(item["severity"] == "error" for item in analysis.diagnostics):
        raise ValueError("Source module imports are invalid: " + json.dumps(analysis.diagnostics, ensure_ascii=False))
    pending = list(referenced_modules({key: value for key, value in source.items() if key != "modules"}))
    used = set()
    while pending:
        name = pending.pop()
        if name in used:
            continue
        used.add(name)
        module = analysis.modules[name]
        pending.extend(symbol.module for symbol, _ in module.imports)
        pending.extend(module.stars)
    return {name: code for name, code in source["modules"].items() if name in used}


def merge(collection, source, group, version):
    if collection.get("format") != "nori-collection" or source.get("format") != "nori-source":
        raise ValueError("Expected a Nori collection and a packed Nori source")
    if group not in collection.get("groups", []):
        raise ValueError("The target group must already exist in the collection")
    original = [member for member in collection["sources"] if member["id"] != source["id"]]
    existing_hosts = {site_host(site) for member in original for site in member.get("sites", [])}
    kept, skipped = [], []
    for site in source["sites"]:
        host = site_host(site)
        if not host:
            raise ValueError("A site needs a homepage or endpoint host: " + site["id"])
        if host in existing_hosts:
            skipped.append({"id": site["id"], "name": site["name"], "host": host})
        else:
            kept.append(copy.deepcopy(site))
            existing_hosts.add(host)
    if not kept:
        raise ValueError("No new sites remain after deduplication")
    member = copy.deepcopy(source)
    member["sites"] = kept
    member["modules"] = used_modules(member)
    member["description"] = member.get("description", "").replace(f"{len(source['sites'])}站小说合集", f"{len(kept)}站小说合集", 1)
    member["group"] = group
    result = copy.deepcopy(collection)
    replaced = False
    for index, value in enumerate(result["sources"]):
        if value["id"] == member["id"]:
            result["sources"][index] = member
            replaced = True
            break
    if not replaced:
        result["sources"].append(member)
    result["version"] = version
    return result, skipped


def validate(collection):
    schema = json.loads((ROOT / "docs/source-collections/schema.json").read_text())
    Draft202012Validator(schema).validate(collection)
    ids = [member["id"] for member in collection["sources"]]
    if len(ids) != len(set(ids)) or collection["id"] in ids:
        raise ValueError("Collection and member IDs must be unique")
    for member in collection["sources"]:
        payload = {key: value for key, value in member.items() if key != "group"}
        report = validate_package(payload)
        if not report.valid:
            raise ValueError(member["id"] + ": " + json.dumps(report.diagnostics, ensure_ascii=False))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--collection", type=Path, required=True)
    parser.add_argument("--source", type=Path, required=True)
    parser.add_argument("--group", required=True)
    parser.add_argument("--version", required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    if args.output.resolve() == args.source.resolve():
        parser.error("The output must not overwrite the source being added")
    collection = json.loads(args.collection.read_text())
    source = json.loads(args.source.read_text())
    result, skipped = merge(collection, source, args.group, args.version)
    validate(result)
    args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")
    print(json.dumps({"status": "valid", "members": len(result["sources"]),
        "sites": sum(len(member.get("sites", [])) for member in result["sources"]),
        "skipped": skipped}, ensure_ascii=False))


if __name__ == "__main__":
    main()
