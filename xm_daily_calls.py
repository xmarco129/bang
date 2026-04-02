#!/usr/bin/env python3
"""Build the XM daily calls list from HubSpot contacts and engagement history."""

from __future__ import annotations

import argparse
import csv
import datetime as dt
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from pathlib import Path
from typing import Any


BASE_URL = "https://api.hubapi.com"
CONTACT_OBJECT_TYPE_ID = "0-1"
DEFAULT_SOURCE_LIST = "XM Contacts - March 2026"
DEFAULT_DESTINATION_LIST = "XM daily calls"
DEFAULT_LIMIT = 300
DEFAULT_STALE_DAYS = 21
DEFAULT_RECENT_CREATED_DAYS = 30
CONNECTED_DURATION_SECONDS = 90
REQUEST_TIMEOUT_SECONDS = 30
CONTACT_BATCH_SIZE = 100
LIST_UPDATE_BATCH_SIZE = 100
SEARCH_PAGE_SIZE = 100
MAX_RETRIES = 6
ASSOCIATION_BATCH_SIZE = 1000

CONNECTED_KEYWORDS = {
    "connected",
    "spoke",
    "conversation",
    "talked",
    "reached",
    "picked up",
    "live conversation",
}

NEGATIVE_CONNECTION_KEYWORDS = {
    "voicemail",
    "left vm",
    "left voicemail",
    "no answer",
    "busy",
    "bad number",
    "wrong number",
    "disconnected",
    "couldn't reach",
    "could not reach",
}

FRUITFUL_KEYWORDS = {
    "interested",
    "follow up",
    "follow-up",
    "send details",
    "send info",
    "good fit",
    "relevant",
    "timing",
    "reconnect",
    "webinar",
    "event",
    "session",
    "call me back",
    "reach back out",
    "circle back",
}

DISQUALIFYING_KEYWORDS = {
    "do not contact",
    "dnc",
    "not interested",
    "unsubscribe",
    "remove me",
    "wrong person",
    "unqualified",
    "disqualified",
}

CONTACT_PROPERTIES = [
    "firstname",
    "lastname",
    "email",
    "phone",
    "company",
    "jobtitle",
    "hubspot_owner_id",
    "hs_lead_status",
    "lifecyclestage",
    "createdate",
    "lastmodifieddate",
]

CALL_PROPERTIES = [
    "hs_call_body",
    "hs_call_duration",
    "hs_call_disposition",
    "hs_call_status",
    "hs_timestamp",
]

NOTE_PROPERTIES = [
    "hs_note_body",
    "hs_timestamp",
]


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Build a daily HubSpot call list for XM contacts."
    )
    parser.add_argument("--source-list", default=DEFAULT_SOURCE_LIST)
    parser.add_argument("--destination-list", default=DEFAULT_DESTINATION_LIST)
    parser.add_argument("--limit", type=int, default=DEFAULT_LIMIT)
    parser.add_argument("--stale-days", type=int, default=DEFAULT_STALE_DAYS)
    parser.add_argument(
        "--env-file",
        default=".env",
        help="Path to the env file containing HUBSPOT_TOKEN.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Do not modify the destination list in HubSpot.",
    )
    parser.add_argument(
        "--write-hubspot",
        action="store_true",
        help="Explicitly allow updating the destination list in HubSpot.",
    )
    parser.add_argument(
        "--owner-email",
        default=os.environ.get("HUBSPOT_OWNER_EMAIL"),
        help="Only include contacts owned by this HubSpot owner email.",
    )
    parser.add_argument(
        "--owner-name",
        default=os.environ.get("HUBSPOT_OWNER_NAME"),
        help="Only include contacts owned by this HubSpot owner full name.",
    )
    parser.add_argument(
        "--recent-created-days",
        type=int,
        default=DEFAULT_RECENT_CREATED_DAYS,
        help="When backfilling outside the source list, only use contacts created within this many days.",
    )
    return parser.parse_args()


def load_env_file(env_path: str) -> None:
    path = Path(env_path)
    if not path.exists():
        return
    for raw_line in path.read_text().splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip())


def chunks(items: list[str], size: int) -> list[list[str]]:
    return [items[index : index + size] for index in range(0, len(items), size)]


def parse_hubspot_datetime(value: str | None) -> dt.datetime | None:
    if not value:
        return None
    value = value.strip()
    try:
        if value.endswith("Z"):
            return dt.datetime.fromisoformat(value.replace("Z", "+00:00"))
        return dt.datetime.fromisoformat(value)
    except ValueError:
        pass
    try:
        milliseconds = int(value)
    except ValueError:
        return None
    return dt.datetime.fromtimestamp(milliseconds / 1000, tz=dt.timezone.utc)


def normalize_text(value: str | None) -> str:
    return (value or "").strip().lower()


def contains_any(text: str, keywords: set[str]) -> bool:
    return any(keyword in text for keyword in keywords)


@dataclass
class Candidate:
    contact_id: str
    score: int
    reason: str
    last_call_at: dt.datetime | None
    never_connected: bool
    fruitful_follow_up: bool
    contact: dict[str, Any]


class HubSpotClient:
    def __init__(self, token: str) -> None:
        self.token = token
        self.owner_cache: dict[str, dict[str, str]] = {}

    def request(
        self,
        method: str,
        path: str,
        *,
        params: dict[str, Any] | None = None,
        body: Any | None = None,
        attempt: int = 0,
    ) -> Any:
        query = ""
        if params:
            query = "?" + urllib.parse.urlencode(params, doseq=True)
        data = None
        headers = {
            "Authorization": f"Bearer {self.token}",
            "Content-Type": "application/json",
            "Accept": "application/json",
        }
        if body is not None:
            data = json.dumps(body).encode("utf-8")
        request = urllib.request.Request(
            f"{BASE_URL}{path}{query}",
            data=data,
            headers=headers,
            method=method,
        )
        try:
            with urllib.request.urlopen(request, timeout=REQUEST_TIMEOUT_SECONDS) as response:
                raw = response.read()
        except urllib.error.HTTPError as exc:
            detail = exc.read().decode("utf-8", errors="replace")
            if exc.code == 429 and attempt < MAX_RETRIES:
                retry_after = exc.headers.get("Retry-After")
                sleep_seconds = float(retry_after) if retry_after else min(2 ** attempt, 20)
                time.sleep(sleep_seconds)
                return self.request(
                    method,
                    path,
                    params=params,
                    body=body,
                    attempt=attempt + 1,
                )
            raise RuntimeError(f"{method} {path} failed: {exc.code} {detail}") from exc
        except urllib.error.URLError as exc:
            raise RuntimeError(f"{method} {path} failed: {exc.reason}") from exc

        if not raw:
            return None
        return json.loads(raw.decode("utf-8"))

    def get_list_by_name(self, list_name: str) -> dict[str, Any] | None:
        encoded_name = urllib.parse.quote(list_name, safe="")
        try:
            response = self.request(
                "GET",
                f"/crm/v3/lists/object-type-id/{CONTACT_OBJECT_TYPE_ID}/name/{encoded_name}",
            )
        except RuntimeError as exc:
            if "404" in str(exc):
                return None
            raise
        return response["list"]

    def create_manual_list(self, list_name: str) -> dict[str, Any]:
        response = self.request(
            "POST",
            "/crm/v3/lists/",
            body={
                "name": list_name,
                "objectTypeId": CONTACT_OBJECT_TYPE_ID,
                "processingType": "MANUAL",
            },
        )
        return response["list"]

    def ensure_manual_list(self, list_name: str) -> dict[str, Any]:
        existing = self.get_list_by_name(list_name)
        if existing:
            if existing["processingType"] not in {"MANUAL", "SNAPSHOT"}:
                raise RuntimeError(
                    f"Destination list '{list_name}' exists but is {existing['processingType']}."
                )
            return existing
        return self.create_manual_list(list_name)

    def fetch_list_memberships(self, list_id: str) -> list[str]:
        memberships: list[str] = []
        after: str | None = None
        while True:
            params: dict[str, Any] = {"limit": 250}
            if after:
                params["after"] = after
            response = self.request(
                "GET",
                f"/crm/v3/lists/{list_id}/memberships",
                params=params,
            )
            for result in response.get("results", []):
                memberships.append(str(result["recordId"]))
            after = response.get("paging", {}).get("next", {}).get("after")
            if not after:
                break
        return memberships

    def clear_list(self, list_id: str) -> None:
        self.request("DELETE", f"/crm/v3/lists/{list_id}/memberships")

    def add_records_to_list(self, list_id: str, record_ids: list[str]) -> None:
        for batch in chunks(record_ids, LIST_UPDATE_BATCH_SIZE):
            self.request("PUT", f"/crm/v3/lists/{list_id}/memberships/add", body=batch)

    def batch_read_contacts(self, contact_ids: list[str]) -> dict[str, dict[str, Any]]:
        contacts: dict[str, dict[str, Any]] = {}
        for batch in chunks(contact_ids, CONTACT_BATCH_SIZE):
            response = self.request(
                "POST",
                "/crm/v3/objects/contacts/batch/read",
                body={
                    "properties": CONTACT_PROPERTIES,
                    "inputs": [{"id": contact_id} for contact_id in batch],
                },
            )
            for result in response.get("results", []):
                contacts[str(result["id"])] = result
        return contacts

    def list_all_contacts(self) -> list[dict[str, Any]]:
        results: list[dict[str, Any]] = []
        after: str | None = None
        while True:
            params: dict[str, Any] = {
                "limit": SEARCH_PAGE_SIZE,
                "properties": CONTACT_PROPERTIES,
            }
            if after:
                params["after"] = after
            response = self.request(
                "GET",
                "/crm/v3/objects/contacts",
                params=params,
            )
            results.extend(response.get("results", []))
            after = response.get("paging", {}).get("next", {}).get("after")
            if not after:
                break
        return results

    def batch_read_associations(
        self, from_object: str, to_object: str, from_ids: list[str]
    ) -> dict[str, list[str]]:
        associations: dict[str, list[str]] = {str(from_id): [] for from_id in from_ids}
        for batch in chunks(from_ids, ASSOCIATION_BATCH_SIZE):
            response = self.request(
                "POST",
                f"/crm/v4/associations/{from_object}/{to_object}/batch/read",
                body={"inputs": [{"id": str(from_id)} for from_id in batch]},
            )
            for result in response.get("results", []):
                from_id = str(result.get("from", {}).get("id", ""))
                to_ids = [str(item.get("toObjectId")) for item in result.get("to", [])]
                associations[from_id] = to_ids
        return associations

    def batch_read_objects(
        self, object_name: str, object_ids: list[str], properties: list[str]
    ) -> dict[str, dict[str, Any]]:
        objects: dict[str, dict[str, Any]] = {}
        for batch in chunks(object_ids, CONTACT_BATCH_SIZE):
            response = self.request(
                "POST",
                f"/crm/v3/objects/{object_name}/batch/read",
                body={
                    "properties": properties,
                    "inputs": [{"id": str(object_id)} for object_id in batch],
                },
            )
            for result in response.get("results", []):
                objects[str(result["id"])] = result
        return objects

    def get_owner(self, owner_id: str | None) -> dict[str, str]:
        if not owner_id:
            return {"name": "", "email": ""}
        if owner_id in self.owner_cache:
            return self.owner_cache[owner_id]
        try:
            response = self.request("GET", f"/crm/v3/owners/{owner_id}")
        except RuntimeError as exc:
            if " 404 " in f" {exc} ":
                self.owner_cache[owner_id] = {"name": "", "email": ""}
                return self.owner_cache[owner_id]
            raise
        full_name = " ".join(
            part for part in [response.get("firstName"), response.get("lastName")] if part
        ).strip()
        self.owner_cache[owner_id] = {
            "name": full_name,
            "email": response.get("email", "") or "",
        }
        return self.owner_cache[owner_id]

    def owner_matches(
        self,
        owner_id: str | None,
        *,
        owner_email: str | None,
        owner_name: str | None,
    ) -> bool:
        if not owner_id:
            return False
        owner = self.get_owner(owner_id)
        if owner_email and normalize_text(owner["email"]) != normalize_text(owner_email):
            return False
        if owner_name and normalize_text(owner["name"]) != normalize_text(owner_name):
            return False
        return bool(owner_email or owner_name)


def call_duration_seconds(call: dict[str, Any]) -> int:
    raw = call.get("properties", {}).get("hs_call_duration")
    if raw in (None, ""):
        return 0
    try:
        return int(raw) // 1000 if int(raw) > 10000 else int(raw)
    except ValueError:
        return 0


def combine_engagement_text(calls: list[dict[str, Any]], notes: list[dict[str, Any]]) -> str:
    parts: list[str] = []
    for call in calls:
        parts.append(call.get("properties", {}).get("hs_call_body", ""))
        parts.append(call.get("properties", {}).get("hs_call_disposition", ""))
        parts.append(call.get("properties", {}).get("hs_call_status", ""))
    for note in notes:
        parts.append(note.get("properties", {}).get("hs_note_body", ""))
    return normalize_text(" ".join(parts))


def assess_contact(
    contact_id: str,
    contact: dict[str, Any],
    calls: list[dict[str, Any]],
    notes: list[dict[str, Any]],
    stale_days: int,
) -> Candidate | None:
    now = dt.datetime.now(dt.timezone.utc)
    combined_text = combine_engagement_text(calls, notes)
    phone = (contact.get("properties", {}).get("phone") or "").strip()

    if not phone:
        return None

    if contains_any(combined_text, DISQUALIFYING_KEYWORDS):
        return None

    last_call_at: dt.datetime | None = None
    connected = False
    for call in calls:
        properties = call.get("properties", {})
        call_at = parse_hubspot_datetime(properties.get("hs_timestamp"))
        if call_at and (last_call_at is None or call_at > last_call_at):
            last_call_at = call_at
        duration = call_duration_seconds(call)
        call_text = normalize_text(
            " ".join(
                [
                    properties.get("hs_call_body", ""),
                    properties.get("hs_call_disposition", ""),
                    properties.get("hs_call_status", ""),
                ]
            )
        )
        has_positive_text = contains_any(call_text, CONNECTED_KEYWORDS)
        has_negative_text = contains_any(call_text, NEGATIVE_CONNECTION_KEYWORDS)
        if duration >= CONNECTED_DURATION_SECONDS or (has_positive_text and not has_negative_text):
            connected = True

    days_since_call = None
    if last_call_at:
        days_since_call = (now - last_call_at).days
        if days_since_call < stale_days:
            return None

    fruitful_follow_up = contains_any(combined_text, FRUITFUL_KEYWORDS)
    never_connected = not connected
    eligible = never_connected or fruitful_follow_up or not calls
    if not eligible:
        return None

    score = 0
    reason_parts: list[str] = []
    if never_connected:
        score += 60
        reason_parts.append("no confirmed live connection in prior calls")
    if fruitful_follow_up:
        score += 45
        reason_parts.append("prior notes suggest a useful follow-up")
    if not calls:
        score += 25
        reason_parts.append("no prior calls found")
    if days_since_call is not None:
        recency_points = min(days_since_call, 90)
        score += recency_points
        reason_parts.append(f"last call was {days_since_call} days ago")
    else:
        score += 30
        reason_parts.append("no call date recorded")

    score += 10

    return Candidate(
        contact_id=contact_id,
        score=score,
        reason="; ".join(reason_parts),
        last_call_at=last_call_at,
        never_connected=never_connected,
        fruitful_follow_up=fruitful_follow_up,
        contact=contact,
    )


def write_outputs(candidates: list[Candidate], client: HubSpotClient) -> tuple[Path, Path]:
    output_dir = Path("outputs")
    output_dir.mkdir(exist_ok=True)
    stamp = dt.datetime.now().strftime("%Y%m%d")
    json_path = output_dir / f"xm_daily_calls_{stamp}.json"
    csv_path = output_dir / f"xm_daily_calls_{stamp}.csv"

    rows: list[dict[str, Any]] = []
    for candidate in candidates:
        properties = candidate.contact.get("properties", {})
        owner_id = properties.get("hubspot_owner_id")
        owner = client.get_owner(owner_id)
        rows.append(
            {
                "contact_id": candidate.contact_id,
                "name": " ".join(
                    part
                    for part in [properties.get("firstname", ""), properties.get("lastname", "")]
                    if part
                ).strip(),
                "company": properties.get("company", ""),
                "phone": properties.get("phone", ""),
                "email": properties.get("email", ""),
                "owner": owner["name"],
                "owner_email": owner["email"],
                "job_title": properties.get("jobtitle", ""),
                "score": candidate.score,
                "last_call_at": candidate.last_call_at.isoformat() if candidate.last_call_at else "",
                "never_connected": candidate.never_connected,
                "fruitful_follow_up": candidate.fruitful_follow_up,
                "reason": candidate.reason,
            }
        )

    json_path.write_text(json.dumps(rows, indent=2))
    with csv_path.open("w", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(rows[0].keys()) if rows else [])
        if rows:
            writer.writeheader()
            writer.writerows(rows)
    return json_path, csv_path


def main() -> int:
    default_env = ".env"
    if os.path.exists(default_env):
        load_env_file(default_env)
    args = parse_args()
    if args.env_file != default_env:
        load_env_file(args.env_file)
    dry_run = args.dry_run or not args.write_hubspot

    token = os.environ.get("HUBSPOT_TOKEN")
    if not token:
        print("HUBSPOT_TOKEN was not found in the environment.", file=sys.stderr)
        return 1
    if not args.owner_email and not args.owner_name:
        print(
            "Set HUBSPOT_OWNER_EMAIL or HUBSPOT_OWNER_NAME so only your owned contacts are pulled.",
            file=sys.stderr,
        )
        return 1

    client = HubSpotClient(token)
    source_list = client.get_list_by_name(args.source_list)
    if not source_list:
        print(f"Source list '{args.source_list}' was not found.", file=sys.stderr)
        return 1

    destination_list = client.ensure_manual_list(args.destination_list)
    source_ids = client.fetch_list_memberships(source_list["listId"])
    if not source_ids:
        print(f"Source list '{args.source_list}' is empty.", file=sys.stderr)
        return 1

    contacts = client.batch_read_contacts(source_ids)
    owned_contacts: dict[str, dict[str, Any]] = {}
    source_contact_ids: set[str] = set()
    for contact_id in source_ids:
        contact = contacts.get(contact_id)
        if not contact:
            continue
        owner_id = contact.get("properties", {}).get("hubspot_owner_id")
        if client.owner_matches(
            owner_id,
            owner_email=args.owner_email,
            owner_name=args.owner_name,
        ):
            owned_contacts[contact_id] = contact
            source_contact_ids.add(contact_id)

    recent_cutoff = dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=args.recent_created_days)
    all_contacts = client.list_all_contacts()
    recent_backfill_count = 0
    for contact in all_contacts:
        contact_id = str(contact["id"])
        if contact_id in owned_contacts:
            continue
        created_at = parse_hubspot_datetime(contact.get("properties", {}).get("createdate"))
        if not created_at or created_at < recent_cutoff:
            continue
        owner_id = contact.get("properties", {}).get("hubspot_owner_id")
        if client.owner_matches(
            owner_id,
            owner_email=args.owner_email,
            owner_name=args.owner_name,
        ):
            owned_contacts[contact_id] = contact
            recent_backfill_count += 1

    owned_contact_ids = list(owned_contacts.keys())
    print(
        f"Loaded {len(source_ids)} contacts from '{args.source_list}' and kept "
        f"{len(source_contact_ids)} owned by {args.owner_name or args.owner_email}. "
        f"Added {recent_backfill_count} recent owned contacts from outside the source list.",
        file=sys.stderr,
    )
    if not owned_contact_ids:
        print("No contacts in the source list are owned by the requested owner.", file=sys.stderr)
        return 1

    call_associations = client.batch_read_associations("contacts", "calls", owned_contact_ids)
    note_associations = client.batch_read_associations("contacts", "notes", owned_contact_ids)

    all_call_ids = sorted(
        {call_id for call_ids in call_associations.values() for call_id in call_ids}
    )
    all_note_ids = sorted(
        {note_id for note_ids in note_associations.values() for note_id in note_ids}
    )
    print(
        f"Found {len(all_call_ids)} associated calls and {len(all_note_ids)} associated notes.",
        file=sys.stderr,
    )
    calls_by_id = client.batch_read_objects("calls", all_call_ids, CALL_PROPERTIES) if all_call_ids else {}
    notes_by_id = client.batch_read_objects("notes", all_note_ids, NOTE_PROPERTIES) if all_note_ids else {}

    candidates: list[Candidate] = []
    for index, contact_id in enumerate(owned_contact_ids, start=1):
        contact = owned_contacts[contact_id]
        calls = [
            calls_by_id[call_id]
            for call_id in call_associations.get(contact_id, [])
            if call_id in calls_by_id
        ]
        notes = [
            notes_by_id[note_id]
            for note_id in note_associations.get(contact_id, [])
            if note_id in notes_by_id
        ]
        candidate = assess_contact(contact_id, contact, calls, notes, args.stale_days)
        if candidate:
            if contact_id in source_contact_ids:
                candidate.score += 1000
                candidate.reason = f"source-list priority; {candidate.reason}"
            else:
                candidate.reason = f"recent backfill; {candidate.reason}"
            candidates.append(candidate)
        if index % 250 == 0:
            print(f"Scored {index} of {len(owned_contact_ids)} owned contacts...", file=sys.stderr)

    candidates.sort(
        key=lambda candidate: (
            -candidate.score,
            candidate.last_call_at or dt.datetime(1970, 1, 1, tzinfo=dt.timezone.utc),
        )
    )
    selected = candidates[: args.limit]

    json_path, csv_path = write_outputs(selected, client)

    if not dry_run:
        try:
            client.clear_list(destination_list["listId"])
            client.add_records_to_list(
                destination_list["listId"], [candidate.contact_id for candidate in selected]
            )
        except RuntimeError as exc:
            print(
                f"Failed to update destination list in HubSpot: {exc}",
                file=sys.stderr,
            )
            print(
                "The generated JSON and CSV outputs were still written locally.",
                file=sys.stderr,
            )
            return 1

    print(
        json.dumps(
            {
                "source_list": args.source_list,
                "source_count": len(source_ids),
                "destination_list": args.destination_list,
                "selected_count": len(selected),
                "dry_run": dry_run,
                "json_output": str(json_path),
                "csv_output": str(csv_path),
            },
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
