'use strict';
// Auto-generated calculator-kit descriptor payload for classic script & CommonJS adapters.
(function (root) {
  const descriptor = Object.freeze({
  "schemaVersion": "1.0.0",
  "id": "vn-trc-183day",
  "revision": "1.0.0",
  "mode": "production",
  "templates": [
    "A",
    "C",
    "D"
  ],
  "crossPeriodPolicy": "eventDate",
  "LAW_META": {
    "region": "VN",
    "jurisdiction": "VN-National",
    "taxYear": 2026,
    "effectiveFrom": "2026-01-01",
    "effectiveTo": "2026-12-31",
    "reviewDue": "2026-12-31",
    "authority": "Quốc hội · 109/2025/QH15",
    "officialUrl": "https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/12/192-vbhn-vpqh.signed.pdf",
    "checkedAt": "2026-12-31",
    "timeZone": "Asia/Ho_Chi_Minh",
    "sources": [
      "Law No. 109/2025/QH15 & Resolution No. 110/2025/UBTVQH15 (2026 5-bracket PIT & 15.5M/6.2M deductions)",
      "Circular No. 111/2013/TT-BTC Art. 1 & Decree 253/2026/ND-CP Art. 4 (183-day residency & TRC/lease test)",
      "General Department of Taxation Vietnam (Non-resident flat 20% PIT on Vietnam-sourced income)",
      "Decree 219/2025/ND-CP (45-10 day Work Permit renewal window)"
    ],
    "exclusions": [
      "Excludes compulsory social/health insurance (BHXH/BHYT) deductions and DTA bilateral relief filings"
    ],
    "assumptions": [
      "Vietnam-sourced monthly gross employment income in integer VND; arrival and departure count as full days by default"
    ]
  },
  "ruleSets": [
    {
      "id": "vn-pit-2026-law109",
      "from": "2026-01-01",
      "toExclusive": "2027-01-01",
      "paramsRef": "vn2026"
    }
  ],
  "format": {
    "currency": "VND",
    "moneyDigits": 0,
    "decimal": ".",
    "group": ",",
    "date": "YYYY-MM-DD",
    "rounding": "HALF_UP"
  },
  "inputs": [
    {
      "id": "daysInVietnam",
      "type": "integer",
      "min": "0",
      "max": "366",
      "default": "183",
      "allowGrouping": false,
      "privacy": "private",
      "required": true
    },
    {
      "id": "hasTrcOr183dLease",
      "type": "boolean",
      "default": false,
      "privacy": "private",
      "required": true
    },
    {
      "id": "hasForeignTaxCert",
      "type": "boolean",
      "default": false,
      "privacy": "private",
      "required": true
    },
    {
      "id": "vnSourcedIncomeVnd",
      "type": "money",
      "min": "0",
      "max": "500000000000",
      "default": "60000000",
      "privacy": "private",
      "required": true
    },
    {
      "id": "dependents",
      "type": "integer",
      "min": "0",
      "max": "8",
      "default": "0",
      "allowGrouping": false,
      "privacy": "private",
      "required": true
    },
    {
      "id": "taxRule",
      "type": "enum",
      "options": [
        "law2026",
        "classic2025"
      ],
      "default": "law2026",
      "privacy": "public",
      "required": true
    }
  ],
  "presets": [
    {
      "id": "resident-183d-60m",
      "kind": "synthetic",
      "values": {
        "daysInVietnam": "183",
        "hasTrcOr183dLease": false,
        "hasForeignTaxCert": false,
        "vnSourcedIncomeVnd": "60000000",
        "dependents": "0",
        "taxRule": "law2026"
      }
    },
    {
      "id": "nonresident-100d-100m",
      "kind": "synthetic",
      "values": {
        "daysInVietnam": "100",
        "hasTrcOr183dLease": false,
        "hasForeignTaxCert": false,
        "vnSourcedIncomeVnd": "100000000",
        "dependents": "0",
        "taxRule": "law2026"
      }
    }
  ],
  "params": {
    "vn2026": {
      "residencyThreshold": "183",
      "nearThreshold": "150",
      "maxDays": "366",
      "maxGrossVnd": "500000000000",
      "maxDependents": "8",
      "nonResidentRatePct": "20",
      "law2026PersonalDed": "15500000",
      "law2026DepDed": "6200000",
      "law2026Brackets": [
        {
          "upTo": "10000000",
          "rateNum": "5"
        },
        {
          "upTo": "30000000",
          "rateNum": "10"
        },
        {
          "upTo": "60000000",
          "rateNum": "20"
        },
        {
          "upTo": "100000000",
          "rateNum": "30"
        },
        {
          "upTo": null,
          "rateNum": "35"
        }
      ],
      "classic2025PersonalDed": "11000000",
      "classic2025DepDed": "4400000",
      "classic2025Brackets": [
        {
          "upTo": "5000000",
          "rateNum": "5"
        },
        {
          "upTo": "10000000",
          "rateNum": "10"
        },
        {
          "upTo": "18000000",
          "rateNum": "15"
        },
        {
          "upTo": "32000000",
          "rateNum": "20"
        },
        {
          "upTo": "52000000",
          "rateNum": "25"
        },
        {
          "upTo": "80000000",
          "rateNum": "30"
        },
        {
          "upTo": null,
          "rateNum": "35"
        }
      ]
    }
  },
  "nodes": [
    {
      "id": "checkedDays",
      "op": "round.clamp",
      "args": [
        "$in.daysInVietnam"
      ],
      "hardMin": {
        "int": "0"
      },
      "hardMax": "$p.maxDays",
      "errorField": "daysInVietnam"
    },
    {
      "id": "checkedGross",
      "op": "round.clamp",
      "args": [
        "$in.vnSourcedIncomeVnd"
      ],
      "hardMin": {
        "int": "0"
      },
      "hardMax": "$p.maxGrossVnd",
      "errorField": "vnSourcedIncomeVnd"
    },
    {
      "id": "checkedDeps",
      "op": "round.clamp",
      "args": [
        "$in.dependents"
      ],
      "hardMin": {
        "int": "0"
      },
      "hardMax": "$p.maxDependents",
      "errorField": "dependents"
    },
    {
      "id": "meets183Days",
      "op": "logic.gte",
      "args": [
        "$n.checkedDays",
        "$p.residencyThreshold"
      ]
    },
    {
      "id": "noForeignTaxCert",
      "op": "logic.not",
      "args": [
        "$in.hasForeignTaxCert"
      ]
    },
    {
      "id": "leaseQualifies",
      "op": "logic.and",
      "args": [
        "$in.hasTrcOr183dLease",
        "$n.noForeignTaxCert"
      ]
    },
    {
      "id": "isResident",
      "op": "logic.or",
      "args": [
        "$n.meets183Days",
        "$n.leaseQualifies"
      ]
    },
    {
      "id": "rawDaysTo183",
      "op": "math.sub",
      "args": [
        "$p.residencyThreshold",
        "$n.checkedDays"
      ]
    },
    {
      "id": "daysTo183",
      "op": "math.max",
      "args": [
        {
          "int": "0"
        },
        "$n.rawDaysTo183"
      ]
    },
    {
      "id": "rawOver183",
      "op": "math.sub",
      "args": [
        "$n.checkedDays",
        "$p.residencyThreshold"
      ]
    },
    {
      "id": "over183",
      "op": "math.max",
      "args": [
        {
          "int": "0"
        },
        "$n.rawOver183"
      ]
    },
    {
      "id": "isNear150",
      "op": "logic.gte",
      "args": [
        "$n.checkedDays",
        "$p.nearThreshold"
      ]
    },
    {
      "id": "nonResOrNear",
      "op": "logic.if",
      "args": [
        "$n.isNear150",
        {
          "literal": "near"
        },
        {
          "literal": "nonresident"
        }
      ]
    },
    {
      "id": "resOrLease",
      "op": "logic.if",
      "args": [
        "$n.meets183Days",
        {
          "literal": "resident"
        },
        {
          "literal": "lease_resident"
        }
      ]
    },
    {
      "id": "residencyStatus",
      "op": "logic.if",
      "args": [
        "$n.isResident",
        "$n.resOrLease",
        "$n.nonResOrNear"
      ]
    },
    {
      "id": "isClassic2025",
      "op": "logic.eq",
      "args": [
        "$in.taxRule",
        {
          "literal": "classic2025"
        }
      ]
    },
    {
      "id": "personalDedVnd",
      "op": "logic.if",
      "args": [
        "$n.isClassic2025",
        "$p.classic2025PersonalDed",
        "$p.law2026PersonalDed"
      ]
    },
    {
      "id": "depUnitDedVnd",
      "op": "logic.if",
      "args": [
        "$n.isClassic2025",
        "$p.classic2025DepDed",
        "$p.law2026DepDed"
      ]
    },
    {
      "id": "depDedVnd",
      "op": "math.mul",
      "args": [
        "$n.checkedDeps",
        "$n.depUnitDedVnd"
      ]
    },
    {
      "id": "totalDedVnd",
      "op": "math.add",
      "args": [
        "$n.personalDedVnd",
        "$n.depDedVnd"
      ]
    },
    {
      "id": "rawAssessable",
      "op": "math.sub",
      "args": [
        "$n.checkedGross",
        "$n.totalDedVnd"
      ]
    },
    {
      "id": "assessableVnd",
      "op": "math.max",
      "args": [
        {
          "int": "0"
        },
        "$n.rawAssessable"
      ]
    },
    {
      "id": "law2026TaxNode",
      "op": "tier.progressive",
      "args": [
        "$n.assessableVnd",
        "$p.law2026Brackets"
      ],
      "rateDenominator": 100,
      "roundAt": "total",
      "rounding": "HALF_UP"
    },
    {
      "id": "classic2025TaxNode",
      "op": "tier.progressive",
      "args": [
        "$n.assessableVnd",
        "$p.classic2025Brackets"
      ],
      "rateDenominator": 100,
      "roundAt": "total",
      "rounding": "HALF_UP"
    },
    {
      "id": "residentPitVnd",
      "op": "logic.if",
      "args": [
        "$n.isClassic2025",
        "$n.classic2025TaxNode",
        "$n.law2026TaxNode"
      ]
    },
    {
      "id": "rawMarginalRatePct",
      "op": "logic.if",
      "args": [
        "$n.isClassic2025",
        "$n.classic2025TaxNode.marginalRateNum",
        "$n.law2026TaxNode.marginalRateNum"
      ]
    },
    {
      "id": "hasAssessable",
      "op": "logic.gt",
      "args": [
        "$n.assessableVnd",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "residentMarginalRatePct",
      "op": "logic.if",
      "args": [
        "$n.hasAssessable",
        "$n.rawMarginalRatePct",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "rawResidentNet",
      "op": "math.sub",
      "args": [
        "$n.checkedGross",
        "$n.residentPitVnd"
      ]
    },
    {
      "id": "residentNetVnd",
      "op": "math.max",
      "args": [
        {
          "int": "0"
        },
        "$n.rawResidentNet"
      ]
    },
    {
      "id": "nonResidentPitVnd",
      "op": "math.mulDivRound",
      "args": [
        "$n.checkedGross",
        "$p.nonResidentRatePct",
        {
          "int": "100"
        }
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "rawNonResidentNet",
      "op": "math.sub",
      "args": [
        "$n.checkedGross",
        "$n.nonResidentPitVnd"
      ]
    },
    {
      "id": "nonResidentNetVnd",
      "op": "math.max",
      "args": [
        {
          "int": "0"
        },
        "$n.rawNonResidentNet"
      ]
    },
    {
      "id": "monthlyDiffVnd",
      "op": "math.sub",
      "args": [
        "$n.nonResidentPitVnd",
        "$n.residentPitVnd"
      ]
    },
    {
      "id": "applicablePitVnd",
      "op": "logic.if",
      "args": [
        "$n.isResident",
        "$n.residentPitVnd",
        "$n.nonResidentPitVnd"
      ]
    },
    {
      "id": "isGrossPositive",
      "op": "logic.gt",
      "args": [
        "$n.checkedGross",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "safeGrossDiv",
      "op": "math.max",
      "args": [
        {
          "int": "1"
        },
        "$n.checkedGross"
      ]
    },
    {
      "id": "rawResEffRateBps",
      "op": "math.mulDivRound",
      "args": [
        "$n.residentPitVnd",
        {
          "int": "10000"
        },
        "$n.safeGrossDiv"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "residentEffRateBps",
      "op": "logic.if",
      "args": [
        "$n.isGrossPositive",
        "$n.rawResEffRateBps",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "nonResidentEffRateBps",
      "op": "logic.if",
      "args": [
        "$n.isGrossPositive",
        {
          "int": "2000"
        },
        {
          "int": "0"
        }
      ]
    }
  ],
  "outputs": [
    {
      "id": "isResident",
      "ref": "$n.isResident",
      "type": "boolean"
    },
    {
      "id": "residencyStatus",
      "ref": "$n.residencyStatus",
      "type": "string"
    },
    {
      "id": "daysTo183",
      "ref": "$n.daysTo183",
      "type": "integer",
      "unit": "days"
    },
    {
      "id": "over183",
      "ref": "$n.over183",
      "type": "integer",
      "unit": "days"
    },
    {
      "id": "personalDedVnd",
      "ref": "$n.personalDedVnd",
      "type": "money"
    },
    {
      "id": "depDedVnd",
      "ref": "$n.depDedVnd",
      "type": "money"
    },
    {
      "id": "assessableVnd",
      "ref": "$n.assessableVnd",
      "type": "money"
    },
    {
      "id": "residentPitVnd",
      "ref": "$n.residentPitVnd",
      "type": "money"
    },
    {
      "id": "residentNetVnd",
      "ref": "$n.residentNetVnd",
      "type": "money"
    },
    {
      "id": "residentMarginalRatePct",
      "ref": "$n.residentMarginalRatePct",
      "type": "integer",
      "unit": "%"
    },
    {
      "id": "residentEffRateBps",
      "ref": "$n.residentEffRateBps",
      "type": "integer",
      "unit": "bps"
    },
    {
      "id": "nonResidentPitVnd",
      "ref": "$n.nonResidentPitVnd",
      "type": "money"
    },
    {
      "id": "nonResidentNetVnd",
      "ref": "$n.nonResidentNetVnd",
      "type": "money"
    },
    {
      "id": "nonResidentEffRateBps",
      "ref": "$n.nonResidentEffRateBps",
      "type": "integer",
      "unit": "bps"
    },
    {
      "id": "monthlyDiffVnd",
      "ref": "$n.monthlyDiffVnd",
      "type": "money"
    },
    {
      "id": "applicablePitVnd",
      "ref": "$n.applicablePitVnd",
      "type": "money"
    }
  ],
  "layout": {
    "blocks": [
      {
        "type": "header"
      },
      {
        "type": "quickInputs"
      },
      {
        "type": "kpi",
        "refs": [
          "isResident",
          "applicablePitVnd"
        ]
      },
      {
        "type": "breakdown"
      },
      {
        "type": "chart"
      },
      {
        "type": "actions"
      },
      {
        "type": "sources"
      }
    ],
    "mobileTabs": [
      "input",
      "result",
      "detail"
    ]
  },
  "privacy": {
    "storage": "optIn",
    "share": "none",
    "shareFields": [],
    "allowSensitiveShare": false
  },
  "oracles": {
    "manifest": "tools/oracles/index.json",
    "required": [
      "VN-TRC-CASE1-183D-EXACT",
      "VN-TRC-CASE2-100D-100M-NONRES",
      "VN-TRC-CASE3-120D-50M-NONRES",
      "VN-TRC-CASE4-90D-TRC-NO-CERT",
      "VN-TRC-CASE5-182D-200M-NONRES",
      "VN-TRC-TRC-OVERRIDDEN-BY-FOREIGN-CERT",
      "VN-TRC-183D-OVERRIDES-FOREIGN-CERT",
      "VN-TRC-PIT2026-60M-0DEP",
      "VN-TRC-PIT2025-60M-0DEP",
      "VN-TRC-PIT2026-DEDUCTION-FLOOR",
      "VN-TRC-PIT2026-CROSSOVER-132M-133M",
      "VN-TRC-PIT2026-ZERO-INCOME"
    ]
  },
  "acceptance": {
    "capabilities": [
      "amount",
      "boundary",
      "field"
    ],
    "print": false,
    "offline": true
  }
});
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = descriptor;
  } else {
    root.CalculatorDescriptor = descriptor;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this));
