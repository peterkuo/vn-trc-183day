# LAW-SPEC: Vietnam 183-Day Tax Residency & TRC vs. 20% Non-Resident PIT (`vn-trc-183day`)

## 1. Metadata & Effective Window
- **App Slug**: `vn-trc-183day`
- **Jurisdiction**: Vietnam (VN — General Department of Taxation / Tổng cục Thuế)
- **Statute / Scheme**: Law on Personal Income Tax & Circular 111/2013/TT-BTC — 183-Day Physical Presence / TRC Residency Test, Resident Progressive Rates (2026: 15.5M/6.2M, 5%–35%), & Non-Resident 20% Flat Rate
- **Active Law Window**: `2026-01-01` to `2026-12-31`
- **Review Due (`reviewDue`)**: `2027-01-15`
- **Currency & Rounding**: VND (₫); rounded to nearest integer VND (`round0`).
- **R0 Status**: `R0-VERIFIED`

## 2. Official Primary Sources
| ID | Authority | Document / Page | Official URL |
|---|---|---|---|
| S1 | General Department of Taxation Vietnam (Tổng cục Thuế) | Circular No. 111/2013/TT-BTC Article 1 — Tax Residency Criteria (183 Days, TRC / 183-Day Lease) | https://www.gdt.gov.vn/ |
| S2 | General Department of Taxation Vietnam (Tổng cục Thuế) | Non-Resident 20% Flat PIT on Vietnam-Sourced Employment Income vs. Resident Progressive Schedule | https://www.gdt.gov.vn/ |

## 3. Statutory Parameters, Rules & Exact Formula

### 3.1 Input Fields & Cross-Field Guards
| Field | Type | Range / Enum | Default | Guard / Validation Rule |
|---|---|---|---|---|
| `daysInVietnam` | integer | `0..366` | `183` | Physical presence days in calendar year or rolling 12 consecutive months (arrival & departure both count as full days). |
| `hasTrcOr183dLease` | boolean | `true` \| `false` | `false` | Holds Temporary Residence Card (TRC) or cumulative `>= 183` day lease in Vietnam. |
| `hasForeignTaxCert` | boolean | `true` \| `false` | `false` | Holds valid foreign Certificate of Tax Residency (overrides TRC/lease test when `daysInVietnam < 183`). |
| `vnSourcedIncomeVnd` | number | `>= 0` | `100000000` | Vietnam-sourced gross employment income in VND. |

### 3.2 Core Statutory Rules (Circular 111 & 2026 PIT, S1, S2)
1. **Tax Resident Test**: `isResident = (daysInVietnam >= 183) or (hasTrcOr183dLease and not hasForeignTaxCert)`.
2. **Tax Resident**: Taxed on **worldwide income** under 2026 progressive brackets (`5%–35%`) with family deductions (`15.5M/mo` personal, `6.2M/mo` dependent).
3. **Tax Non-Resident**: Taxed on **Vietnam-sourced income only** at a **flat `20%`** rate (`nonResidentPitVnd = round0(vnSourcedIncomeVnd * 0.20)`) with **zero** personal/dependent deductions.

### 3.3 Exact Calculation Algorithm
```text
isResident = (daysInVietnam >= 183) or (hasTrcOr183dLease and not hasForeignTaxCert)
nonResidentPitVnd = isResident ? null : round0(vnSourcedIncomeVnd * 0.20)
```

## 4. Independent Ground-Truth Spot Checks (5 Cases)
1. **Case 1 (183 days exact -> Tax Resident)**: `daysInVietnam=183, hasTrcOr183dLease=false, hasForeignTaxCert=false, isResident=true` (S1).
2. **Case 2 (100 days, no TRC, VN income 100M -> Non-Resident 20% flat = 20,000,000 VND)**: `daysInVietnam=100, hasTrcOr183dLease=false, vnSourcedIncomeVnd=100000000, isResident=false, nonResidentPitVnd=20000000` (S2).
3. **Case 3 (120 days, no TRC, VN income 50M -> Non-Resident 20% flat = 10,000,000 VND, 0 deductions)**: `daysInVietnam=120, hasTrcOr183dLease=false, vnSourcedIncomeVnd=50000000, isResident=false, nonResidentPitVnd=10000000` (S2).
4. **Case 4 (90 days WITH TRC & no foreign tax cert -> deemed Tax Resident)**: `daysInVietnam=90, hasTrcOr183dLease=true, hasForeignTaxCert=false, isResident=true` (S1).
5. **Case 5 (182 days, no TRC/lease -> Tax Non-Resident 20% flat on 200M = 40,000,000 VND)**: `daysInVietnam=182, hasTrcOr183dLease=false, vnSourcedIncomeVnd=200000000, isResident=false, nonResidentPitVnd=40000000` (S1, S2).

## 5. Uncertainties & Open Questions
- None.

## 6. Change Verification Gate Log
| Date | Verified By | Status | Summary | Sources Checked |
|---|---|---|---|---|
| 2026-12-31 | codex-law-backfill | `verified-enacted-in-force` | Verified Vietnam 183-day / TRC residency test and 20% flat non-resident PIT vs progressive resident rules across 5 independent spot checks before runtime audit. | S1, S2 |
| 2026-12-31 | R0 Auditor P2-T1-B16 | `verified-enacted-in-force` | Blind runtime audit of `calc.js` matched 183-day/TRC residency test, 20% flat non-resident PIT vs 2026 5-tier resident PIT, and all 5 spot checks; upgraded to R0-VERIFIED. | S1, S2 |
