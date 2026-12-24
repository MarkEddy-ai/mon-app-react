import json
import pathlib
import openpyxl

raw_path = pathlib.Path("staging-data/raw/creance port de khemisti au 31.06.2026.xlsx")
norm_dir = pathlib.Path("staging-data/normalized")
quar_dir = pathlib.Path("staging-data/quarantine")
norm_dir.mkdir(parents=True, exist_ok=True)
quar_dir.mkdir(parents=True, exist_ok=True)

wb = openpyxl.load_workbook(raw_path, data_only=True)
ws = wb[wb.sheetnames[0]]

cur_client = ""
cur_code = ""
valid = []
quar = []

for i, r in enumerate(ws.iter_rows(min_row=5, values_only=True), start=5):
    cells = list(r)
    client = cells[0] if len(cells) > 0 else None
    code = cells[1] if len(cells) > 1 else None
    fact_no = cells[2] if len(cells) > 2 else None
    dt = cells[3] if len(cells) > 3 else None
    montant = cells[4] if len(cells) > 4 else None
    obs = cells[5] if len(cells) > 5 else ""

    if client and str(client).strip():
        cur_client = str(client).strip()
    if code and str(code).strip():
        cur_code = str(code).strip().upper()

    combined = f"{client or ''} {code or ''} {dt or ''}".upper()
    if "TOTAL" in combined:
        quar.append({
            "row": i,
            "reason": "SUBTOTAL_OR_TOTAL",
            "client": cur_client,
            "code": cur_code,
            "montant": montant,
        })
        continue

    if montant in (None, ""):
        continue

    try:
        raw_num = montant if isinstance(montant, (int, float)) else float(str(montant).replace(" ", "").replace(",", "."))
        cents = round(raw_num * 100)
    except Exception:
        quar.append({
            "row": i,
            "reason": "INVALID_AMOUNT",
            "client": cur_client,
            "code": cur_code,
            "montant": montant,
        })
        continue

    if cents < 0:
        quar.append({
            "row": i,
            "reason": "NEGATIVE_OR_AVOIR",
            "client": cur_client,
            "code": cur_code,
            "cents": cents,
            "obs": str(obs or "").strip(),
        })
        continue

    if not cur_code:
        quar.append({
            "row": i,
            "reason": "MISSING_CLIENT_CODE",
            "client": cur_client,
            "cents": cents,
            "factNo": str(fact_no or "").strip(),
        })
        continue

    date_str = dt.isoformat()[:10] if hasattr(dt, "isoformat") else str(dt or "").strip()
    valid.append({
        "portCode": "KHM",
        "clientCode": cur_code,
        "clientName": cur_client,
        "factureRef": str(fact_no or "").strip(),
        "date": date_str,
        "amountCents": cents,
        "obs": str(obs or "").strip(),
        "sourceRow": i,
    })

(norm_dir / "khemisti_creances_norm.json").write_text(
    json.dumps(valid, ensure_ascii=False, indent=2), encoding="utf-8"
)
(quar_dir / "khemisti_creances_quarantine.json").write_text(
    json.dumps(quar, ensure_ascii=False, indent=2), encoding="utf-8"
)

total_da = sum(x["amountCents"] for x in valid) / 100
print(f"OK Khemisti créances : {len(valid)} valides ({total_da:.2f} DA), {len(quar)} quarantaine")
