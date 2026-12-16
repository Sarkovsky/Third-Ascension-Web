"""Builds a multi-sheet Excel (.xlsx) workbook of all dispatches, parameters, and results.

Reads:
  data/issues.csv
  data/options.csv
  web/js/content.js (via Node JSON export)

Writes:
  data/dispatches_database.xlsx
  web/data/dispatches_database.xlsx

Run:
  python3 tools/export_spreadsheet.py
"""
from collections import Counter
import csv
import json
import os
import shutil
import subprocess
from xml.sax.saxutils import escape
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def col_letter(idx):
    s = ""
    while idx > 0:
        idx, rem = divmod(idx - 1, 26)
        s = chr(65 + rem) + s
    return s


def load_csv(path):
    with open(path, "r", encoding="utf-8", newline="") as f:
        rows = list(csv.reader(f))
    return rows[0], rows[1:]


def load_content_params():
    cmd = [
        "node",
        "--input-type=module",
        "-e",
        "import * as C from './web/js/content.js'; console.log(JSON.stringify(C));",
    ]
    out = subprocess.check_output(cmd, cwd=ROOT, text=True)
    return json.loads(out)


def clean_xml_str(val):
    s = "" if val is None else str(val)
    # Strip invalid XML 1.0 control characters
    return "".join(ch for ch in s if ch in ("\t", "\n", "\r") or ord(ch) >= 0x20)


def parse_number(v):
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return v
    return None


class WorkbookBuilder:
    def __init__(self):
        self.sheets = []
        self.sst = []
        self.sst_map = {}

    def intern(self, text):
        s = clean_xml_str(text)
        idx = self.sst_map.get(s)
        if idx is None:
            idx = len(self.sst)
            self.sst_map[s] = idx
            self.sst.append(s)
        return idx

    def add_sheet(self, name, rows, col_widths=None, freeze_top=True, auto_filter=False, header_rows=1):
        self.sheets.append({
            "name": name[:31],
            "rows": rows,
            "widths": col_widths or [],
            "freeze_top": freeze_top,
            "auto_filter": auto_filter,
            "header_rows": header_rows,
        })

    def _sheet_xml(self, sheet):
        rows = sheet["rows"]
        widths = sheet["widths"]
        max_col = max((len(r) for r in rows), default=1)
        lines = [
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
            '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
        ]
        if sheet["freeze_top"]:
            lines.append('<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>')
        else:
            lines.append('<sheetViews><sheetView workbookViewId="0"/></sheetViews>')
        lines.append('<sheetFormatPr defaultRowHeight="18"/>')
        if widths:
            lines.append("<cols>")
            for idx, w in enumerate(widths, start=1):
                lines.append(f'<col min="{idx}" max="{idx}" width="{w}" customWidth="1"/>')
            lines.append("</cols>")
        lines.append("<sheetData>")
        hdr_n = sheet["header_rows"]
        for r_idx, row in enumerate(rows, start=1):
            is_hdr = r_idx <= hdr_n
            ht = ' ht="24" customHeight="1"' if is_hdr else ""
            lines.append(f'<row r="{r_idx}"{ht}>')
            for c_idx, val in enumerate(row, start=1):
                ref = f"{col_letter(c_idx)}{r_idx}"
                num = parse_number(val)
                if num is not None:
                    style = 1 if is_hdr else 2
                    lines.append(f'<c r="{ref}" s="{style}"><v>{num}</v></c>')
                elif val is not None and val != "":
                    s_idx = self.intern(val)
                    style = 1 if is_hdr else 3
                    lines.append(f'<c r="{ref}" t="s" s="{style}"><v>{s_idx}</v></c>')
            lines.append("</row>")
        lines.append("</sheetData>")
        if sheet["auto_filter"] and rows:
            lines.append(f'<autoFilter ref="A1:{col_letter(max_col)}{len(rows)}"/>')
        lines.append("</worksheet>")
        return "".join(lines)

    def write(self, path):
        # First pass builds all sheet XMLs so shared string table is finalized
        sheet_xmls = [self._sheet_xml(s) for s in self.sheets]

        sst_xml = [
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
            f'<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="{len(self.sst)}" uniqueCount="{len(self.sst)}">',
        ]
        for s in self.sst:
            preserve = ' xml:space="preserve"' if s.startswith(" ") or s.endswith(" ") or "\n" in s else ""
            sst_xml.append(f"<si><t{preserve}>{escape(s)}</t></si>")
        sst_xml.append("</sst>")

        styles_xml = (
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            '<fonts count="2">'
            '<font><sz val="10"/><name val="Calibri"/><color rgb="FF0F172A"/></font>'
            '<font><b/><sz val="10"/><name val="Calibri"/><color rgb="FFFFFFFF"/></font>'
            '</fonts>'
            '<fills count="3">'
            '<fill><patternFill patternType="none"/></fill>'
            '<fill><patternFill patternType="gray125"/></fill>'
            '<fill><patternFill patternType="solid"><fgColor rgb="FF101829"/></patternFill></fill>'
            '</fills>'
            '<borders count="2">'
            '<border><left/><right/><top/><bottom/><diagonal/></border>'
            '<border><left style="thin"><color rgb="FFCBD5E1"/></left><right style="thin"><color rgb="FFCBD5E1"/></right><top style="thin"><color rgb="FFCBD5E1"/></top><bottom style="thin"><color rgb="FFCBD5E1"/></bottom><diagonal/></border>'
            '</borders>'
            '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
            '<cellXfs count="4">'
            '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
            '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment vertical="center" wrapText="1"/></xf>'
            '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"><alignment vertical="top" horizontal="right"/></xf>'
            '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"><alignment vertical="top" wrapText="1"/></xf>'
            '</cellXfs>'
            '</styleSheet>'
        )

        wb_sheets = []
        wb_rels = []
        ct_overrides = [
            '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>',
            '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>',
            '<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>',
        ]
        for idx, s in enumerate(self.sheets, start=1):
            wb_sheets.append(f'<sheet name="{escape(s["name"])}" sheetId="{idx}" r:id="rId{idx}"/>')
            wb_rels.append(f'<Relationship Id="rId{idx}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet{idx}.xml"/>')
            ct_overrides.append(f'<Override PartName="/xl/worksheets/sheet{idx}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>')

        next_rel = len(self.sheets) + 1
        wb_rels.append(f'<Relationship Id="rId{next_rel}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>')
        wb_rels.append(f'<Relationship Id="rId{next_rel + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>')

        content_types = (
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            '<Default Extension="xml" ContentType="application/xml"/>'
            + "".join(ct_overrides)
            + "</Types>"
        )
        root_rels = (
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
            "</Relationships>"
        )
        workbook_xml = (
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
            'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
            "<sheets>" + "".join(wb_sheets) + "</sheets></workbook>"
        )
        workbook_rels = (
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            + "".join(wb_rels)
            + "</Relationships>"
        )

        os.makedirs(os.path.dirname(path), exist_ok=True)
        with zipfile.ZipFile(path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
            zf.writestr("[Content_Types].xml", content_types)
            zf.writestr("_rels/.rels", root_rels)
            zf.writestr("xl/workbook.xml", workbook_xml)
            zf.writestr("xl/_rels/workbook.xml.rels", workbook_rels)
            zf.writestr("xl/styles.xml", styles_xml)
            zf.writestr("xl/sharedStrings.xml", "".join(sst_xml))
            for idx, xml in enumerate(sheet_xmls, start=1):
                zf.writestr(f"xl/worksheets/sheet{idx}.xml", xml)


def to_int_cols(row, int_indices):
    out = list(row)
    for idx in int_indices:
        if idx < len(out) and out[idx] != "":
            try:
                out[idx] = int(out[idx])
            except ValueError:
                pass
    return out


def main():
    iss_hdr, iss_rows = load_csv(os.path.join(ROOT, "data", "issues.csv"))
    opt_hdr, opt_rows = load_csv(os.path.join(ROOT, "data", "options.csv"))
    C = load_content_params()

    issue_title = {r[0]: r[5] for r in iss_rows}
    opts_by_issue = {}
    for r in opt_rows:
        opts_by_issue.setdefault(r[1], []).append(r)

    wb = WorkbookBuilder()

    # Sheet 1: Summary
    tier_counts = Counter(r[3] for r in iss_rows)
    cat_counts = Counter(r[2] for r in iss_rows)
    fam_counts = Counter((r[1], r[2]) for r in iss_rows)
    fam_opt_counts = Counter(r[2] for r in opt_rows)

    summary_rows = [
        ["Metric", "Value", "Notes"],
        ["Total Dispatches", len(iss_rows), "Seeded database across Type I, Type II, and Type III"],
        ["Total Option Rows", len(opt_rows), "3 to 4 policy options per dispatch"],
        ["Scenario Families", len(fam_counts), "Distinct narrative & mechanical templates"],
        ["Dispatch Recharge Range (ms)", f"{C['DISPATCH_MIN_MS']} – {C['DISPATCH_MAX_MS']}", f"{C['DISPATCH_MIN_MS'] // 60000}–{C['DISPATCH_MAX_MS'] // 60000} minutes per dispatch (cap 5 / 10 / 15 by Type)"],
        ["Decadence Phase AP", C["DECADENCE_PHASE_AP"], "Late mid-game activation threshold (Type II 600+ AP or Type III)"],
        ["Decadence Fall / Recover / Permanent", f"{C['DECADENCE_FALL_AT']} / {C['DECADENCE_RECOVER_AT']} / {C['DECADENCE_PERMANENT_AT']}", f"Min Civic Trust for standard recovery: {C['DECADENCE_TRUST_MIN']}"],
        ["", "", ""],
        ["Tier Breakdown", "Dispatches", "Share %"],
    ]
    for tier_name, cnt in sorted(tier_counts.items()):
        summary_rows.append([tier_name, cnt, round(cnt / len(iss_rows) * 100, 1)])

    summary_rows.append(["", "", ""])
    summary_rows.append(["Category Breakdown", "Dispatches", "Options"])
    cat_opt_counts = Counter(r[3] for r in opt_rows)
    for cat_name, cnt in sorted(cat_counts.items()):
        summary_rows.append([cat_name, cnt, cat_opt_counts[cat_name]])

    summary_rows.append(["", "", ""])
    summary_rows.append(["Scenario Family", "Category", "Dispatches / Options"])
    for (fam, cat), cnt in sorted(fam_counts.items()):
        summary_rows.append([fam, cat, f"{cnt} / {fam_opt_counts[fam]}"])

    wb.add_sheet("Summary", summary_rows, col_widths=[36, 20, 56], freeze_top=True, auto_filter=False)

    # Sheet 2: Dispatches
    dispatches_sheet = [iss_hdr] + [to_int_cols(r, [11, 12]) for r in iss_rows]
    wb.add_sheet(
        "Dispatches",
        dispatches_sheet,
        col_widths=[12, 20, 16, 19, 10, 38, 34, 24, 58, 40, 18, 14, 10],
        freeze_top=True,
        auto_filter=True,
    )

    # Sheet 3: Options & Results
    opt_hdr_full = opt_hdr + ["Follow-On Title"]
    opt_sheet_rows = [opt_hdr_full]
    opt_int_cols = [5, 9, 11, 12, 13, 14, 15, 16, 17, 18, 19, 22]
    for r in opt_rows:
        fol_id = r[23]
        fol_ti = issue_title.get(fol_id, "") if fol_id else ""
        opt_sheet_rows.append(to_int_cols(r, opt_int_cols) + [fol_ti])
    wb.add_sheet(
        "Options & Results",
        opt_sheet_rows,
        col_widths=[13, 12, 20, 16, 19, 9, 6, 42, 50, 16, 28, 11, 13, 15, 13, 13, 11, 14, 13, 12, 10, 22, 16, 15, 34],
        freeze_top=True,
        auto_filter=True,
    )

    # Sheet 4: Dispatch Matrix (1 row per dispatch with A/B/C/D columns)
    matrix_hdr = [
        "Issue ID", "Family", "Category", "Tier", "Title", "Requirement", "Prompt", "Complication",
        "Opt A", "Opt A Cost", "Opt A Result (Δ Stats / Decadence / Follow-On)",
        "Opt B", "Opt B Cost", "Opt B Result (Δ Stats / Decadence / Follow-On)",
        "Opt C", "Opt C Cost", "Opt C Result (Δ Stats / Decadence / Follow-On)",
        "Opt D", "Opt D Cost", "Opt D Result (Δ Stats / Decadence / Follow-On)",
    ]
    matrix_rows = [matrix_hdr]
    stat_labels = ["Econ", "Civ", "Pol", "Eng", "Lum", "Stab", "AP"]
    for ir in iss_rows:
        iid = ir[0]
        o_list = opts_by_issue.get(iid, [])
        row = [iid, ir[1], ir[2], ir[3], ir[5], ir[6], ir[8], f"{ir[9]} ({ir[10]} {ir[11]})" if ir[9] else ""]
        for k in range(4):
            if k < len(o_list):
                o = o_list[k]
                cost_str = f"{o[9]} Lm" + (f"; {o[10]}" if o[10] else "")
                deltas = [f"{stat_labels[j]} {o[11 + j]}" for j in range(7) if o[11 + j] != "0"]
                if o[18] != "0" or o[19] != "0":
                    deltas.append(f"Trust {o[18]} / Dec {o[19]}")
                if o[20]:
                    deltas.append(f"Fate: {o[20]}")
                if o[22] != "0":
                    deltas.append(f"{o[21]} {o[22]}%")
                if o[23]:
                    deltas.append(f"Next: {o[23]}")
                row.extend([o[7], cost_str, " | ".join(deltas)])
            else:
                row.extend(["", "", ""])
        matrix_rows.append(row)

    wb.add_sheet(
        "Dispatch Matrix",
        matrix_rows,
        col_widths=[12, 18, 15, 18, 32, 26, 48, 28, 32, 20, 38, 32, 20, 38, 32, 20, 38, 32, 20, 38],
        freeze_top=True,
        auto_filter=True,
    )

    # Sheet 5: Game Parameters
    param_rows = [["Section", "ID / Key", "Name", "Stage / Axes", "Cost / Threshold", "Parameters / Modifiers", "Notes"]]
    for dk, dv in C["DOCTRINES"].items():
        res_txt = json.dumps(dv["res"]) if dv.get("res") else "Dynamic"
        start_txt = json.dumps(dv["start"]) if dv.get("start") else "Center of compass"
        param_rows.append(["Doctrine", dk, dv["name"], " · ".join(dv["axis"]), res_txt, f"Perk: {dv['perk'][1]} | Weak: {dv['weak'][1]}", start_txt])
    for hk, hv in C["HOMEWORLDS"].items():
        param_rows.append(["Homeworld", hk, hv["name"], f"Produces {hv['prod']}", "+50% homeworld bonus", json.dumps(hv["bonus"]), hv["story"]])
    for t in C["TIERS"]:
        rite = C["RITES"].get(str(t["n"] + 1 if t["n"] < 3 else 4), {})
        param_rows.append(["Energy Tier", f"T{t['n']}", t["name"], t["sub"], f"{t['at']} AP", f"Next Rite: {json.dumps(rite)}", f"Slots: {2 + 2 * t['n']} | Dispatch Cap: {5 * t['n']}"])
    param_rows.append(["Energy Tier", "Ascension", "Third Ascension", "Galaxy", f"{C['ASCENSION_AT']} AP", f"Rite: {json.dumps(C['RITES']['4'])}", "Requires 2 Type III projects"])
    for c in C["COMMODITIES"]:
        param_rows.append(["Commodity", c["id"], c["name"], c["cat"].title(), f"Base {c['base']} Lm", f"Vol {c['vol']} | Liquidity {c['liq']}", f"Short: {c['short']}"])
    for pk, pv in C["PLANTS"].items():
        param_rows.append(["Industrial Plant", pk, pv["name"], f"Type {pv['tier']}", json.dumps(pv["buildCost"]), f"In: {json.dumps(pv['in'])} + {pv['lm']} Lm -> {pv['out']} unit", pv["app"]])
    for p in C["PROJECTS"]:
        param_rows.append(["Project", p["id"], p["name"], f"Type {p['t']}", json.dumps(p["cost"]), f"{p['turns']} turns | {json.dumps(p['fx'])}", p["desc"]])
    for p in C["HORIZON_WORKS"]:
        param_rows.append(["Horizon Work", p["id"], p["name"], "Post-Ascension", json.dumps(p["cost"]), f"{p['turns']} turns | {json.dumps(p['fx'])}", p["desc"]])
    for b in C["LEGACY_BOONS"]:
        param_rows.append(["Legacy Boon", b["id"], b["name"], "Seed Cycle", "Seed Expedition", b["id"], b["desc"]])
    for s in C["ACCORD_SUMMITS"]:
        param_rows.append(["Accord Summit", s["id"], s["title"], "Federated Ally", "Every 7 turns", f"{len(s['o'])} options", s["prompt"]])
    for ch in C["CYCLE_CHALLENGES"]:
        param_rows.append(["Cycle Focus", ch["id"], ch["name"], "Challenge", "Third Ascension", ch["id"], ch["desc"]])
    for sk, sv in C["SHIPS"].items():
        param_rows.append(["Ship", sk, sv["name"], f"Beats {sv['beats']}", json.dumps(sv["cost"]), f"Atk {sv['atk']} | Hull {sv['hp']} | Upkeep {sv['upkeep']} Lm", f"Fuel: 1 He-3 per {C['FUEL_PER_SHIPS']} ships"])

    wb.add_sheet(
        "Game Parameters",
        param_rows,
        col_widths=[18, 16, 26, 20, 32, 48, 44],
        freeze_top=True,
        auto_filter=True,
    )

    data_xlsx = os.path.join(ROOT, "data", "dispatches_database.xlsx")
    wb.write(data_xlsx)
    print("wrote", data_xlsx, "size", os.path.getsize(data_xlsx), "bytes")


if __name__ == "__main__":
    main()
