export const evidence:{date:string;node:string;cpu:string;hybrid:string;transport:string;links:number;txs:number;batch:number;rounds:number;tps:number;elapsed:number;serial:number;parallel:number;screenChecks:number;latency:{total:number;mean:number;median:number;p95:number;max:number};[name:string]:unknown}={
  "hybridSample": {
    "version": "0.5.0",
    "capturedAt": "2026-12-28T06:57:00.678Z",
    "node": "v24.21.0",
    "cpu": "AMD Ryzen 5 7500X3D 6-Core Processor           ",
    "scope": "Short single-host hybrid sample. Includes status, nonce, Node signing and HTTP submission through commit. Excludes setup, faucet, simulation and replay.",
    "walletSuite": 3,
    "validatorSuite": 3,
    "validators": 4,
    "payments": 32,
    "batches": 4,
    "batchSize": 8,
    "votes": 16,
    "elapsedMs": 5386.8704,
    "transactionsPerSecond": 5.940369384049039,
    "times": [
      {
        "signAndReadMs": 718.5819000000001,
        "submitToCommitMs": 639.2588000000001,
        "totalMs": 1357.8407000000002
      },
      {
        "signAndReadMs": 722.5820999999996,
        "submitToCommitMs": 619.7404999999999,
        "totalMs": 1342.3225999999995
      },
      {
        "signAndReadMs": 711.4182000000001,
        "submitToCommitMs": 618.7182999999995,
        "totalMs": 1330.1364999999996
      },
      {
        "signAndReadMs": 718.0082999999995,
        "submitToCommitMs": 638.5623000000005,
        "totalMs": 1356.5706
      }
    ],
    "verified": true
  },
  "fast": {
    "version": "0.11.0",
    "capturedAt": "2026-12-28T12:34:42.567Z",
    "node": "v24.21.0",
    "cpu": "AMD Ryzen 5 7500X3D 6-Core Processor",
    "logicalCores": 12,
    "signingThreads": "8",
    "rounds": 3,
    "physicalHosts": 1,
    "validators": 4,
    "suite": 4,
    "keyBytes": 2001,
    "signatureBytes": 38974,
    "verified": true,
    "scope": "First wallet read through last HTTP commit, including signing. Streams include certified archive checks and settle all recipients at the final part. Excludes network creation, faucet, recipient key generation and final replay. Each payout instruction is one transaction. Votes excluded.",
    "baselineTPS": 5.940369384049039,
    "matched": {
      "mode": "matched",
      "batch": 8,
      "blocks": 4,
      "recipients": 1,
      "transactions": 32,
      "credits": 32,
      "medianTPS": 65.099,
      "medianCreditsPerSecond": 65.099,
      "p95ReceiptIntervalMs": 136.3157000000001,
      "runs": [
        {
          "elapsedMs": 494.58700000000044,
          "tps": 64.7,
          "creditsPerSecond": 64.7,
          "bodyBytes": 2594291,
          "split": [
            {
              "signAndReadMs": 38.54600000000028,
              "submitToCommitMs": 97.13389999999981,
              "receiptIntervalMs": 135.6812
            },
            {
              "signAndReadMs": 39.15939999999955,
              "submitToCommitMs": 82.13060000000041,
              "receiptIntervalMs": 121.29609999999957
            },
            {
              "signAndReadMs": 40.70329999999922,
              "submitToCommitMs": 77.19950000000063,
              "receiptIntervalMs": 117.90399999999954
            },
            {
              "signAndReadMs": 38.57470000000012,
              "submitToCommitMs": 81.11880000000019,
              "receiptIntervalMs": 119.69430000000011
            }
          ]
        },
        {
          "elapsedMs": 491.5556999999999,
          "tps": 65.099,
          "creditsPerSecond": 65.099,
          "bodyBytes": 2594291,
          "split": [
            {
              "signAndReadMs": 37.5639000000001,
              "submitToCommitMs": 95.7560999999996,
              "receiptIntervalMs": 133.32070000000022
            },
            {
              "signAndReadMs": 39.537099999999555,
              "submitToCommitMs": 81.61750000000029,
              "receiptIntervalMs": 121.15499999999975
            },
            {
              "signAndReadMs": 39.41940000000068,
              "submitToCommitMs": 81.81209999999919,
              "receiptIntervalMs": 121.23190000000068
            },
            {
              "signAndReadMs": 38.98109999999997,
              "submitToCommitMs": 76.86300000000028,
              "receiptIntervalMs": 115.84450000000015
            }
          ]
        },
        {
          "elapsedMs": 487.77679999999964,
          "tps": 65.604,
          "creditsPerSecond": 65.604,
          "bodyBytes": 2594291,
          "split": [
            {
              "signAndReadMs": 41.72400000000016,
              "submitToCommitMs": 84.66129999999976,
              "receiptIntervalMs": 126.38580000000002
            },
            {
              "signAndReadMs": 41.2521999999999,
              "submitToCommitMs": 95.0632000000005,
              "receiptIntervalMs": 136.3157000000001
            },
            {
              "signAndReadMs": 39.77440000000024,
              "submitToCommitMs": 74.7519999999995,
              "receiptIntervalMs": 114.52670000000035
            },
            {
              "signAndReadMs": 39.79449999999997,
              "submitToCommitMs": 70.75000000000091,
              "receiptIntervalMs": 110.54480000000058
            }
          ]
        }
      ]
    },
    "pipeline": {
      "mode": "pipeline",
      "batch": 24,
      "blocks": 6,
      "recipients": 1,
      "transactions": 144,
      "credits": 144,
      "medianTPS": 93.119,
      "medianCreditsPerSecond": 93.119,
      "p95ReceiptIntervalMs": 273.79320000000007,
      "runs": [
        {
          "elapsedMs": 1562.7196999999996,
          "tps": 92.147,
          "creditsPerSecond": 92.147,
          "bodyBytes": 9195376,
          "split": [
            {
              "receiptIntervalMs": 267.7399000000005
            },
            {
              "receiptIntervalMs": 246.82749999999942
            },
            {
              "receiptIntervalMs": 252.0607999999993
            },
            {
              "receiptIntervalMs": 253.84920000000056
            },
            {
              "receiptIntervalMs": 268.3068000000003
            },
            {
              "receiptIntervalMs": 273.79320000000007
            }
          ]
        },
        {
          "elapsedMs": 1508.8343000000004,
          "tps": 95.438,
          "creditsPerSecond": 95.438,
          "bodyBytes": 9195376,
          "split": [
            {
              "receiptIntervalMs": 253.00580000000082
            },
            {
              "receiptIntervalMs": 260.4850999999999
            },
            {
              "receiptIntervalMs": 246.65099999999984
            },
            {
              "receiptIntervalMs": 254.28980000000047
            },
            {
              "receiptIntervalMs": 252.6263999999992
            },
            {
              "receiptIntervalMs": 241.77030000000013
            }
          ]
        },
        {
          "elapsedMs": 1546.4051,
          "tps": 93.119,
          "creditsPerSecond": 93.119,
          "bodyBytes": 9195376,
          "split": [
            {
              "receiptIntervalMs": 258.70550000000003
            },
            {
              "receiptIntervalMs": 249.72659999999996
            },
            {
              "receiptIntervalMs": 273.1756999999998
            },
            {
              "receiptIntervalMs": 261.5704999999998
            },
            {
              "receiptIntervalMs": 259.35809999999947
            },
            {
              "receiptIntervalMs": 243.8636000000006
            }
          ]
        }
      ]
    },
    "payout": {
      "mode": "payout",
      "batch": 1,
      "blocks": 4,
      "recipients": 2048,
      "transactions": 4,
      "credits": 8192,
      "medianTPS": 6.259,
      "medianCreditsPerSecond": 12818.625,
      "p95ReceiptIntervalMs": 186.29030000000057,
      "runs": [
        {
          "elapsedMs": 650.9377999999997,
          "tps": 6.145,
          "creditsPerSecond": 12584.92,
          "bodyBytes": 1749324,
          "split": [
            {
              "signAndReadMs": 30.13510000000133,
              "submitToCommitMs": 156.15489999999954,
              "receiptIntervalMs": 186.29030000000057
            },
            {
              "signAndReadMs": 36.02129999999852,
              "submitToCommitMs": 126.85339999999997,
              "receiptIntervalMs": 162.87499999999818
            },
            {
              "signAndReadMs": 33.91509999999835,
              "submitToCommitMs": 117.95110000000204,
              "receiptIntervalMs": 151.8665000000001
            },
            {
              "signAndReadMs": 33.24959999999919,
              "submitToCommitMs": 116.65270000000237,
              "receiptIntervalMs": 149.90269999999873
            }
          ]
        },
        {
          "elapsedMs": 631.5849999999991,
          "tps": 6.333,
          "creditsPerSecond": 12970.542,
          "bodyBytes": 1749324,
          "split": [
            {
              "signAndReadMs": 28.765299999999115,
              "submitToCommitMs": 156.40049999999974,
              "receiptIntervalMs": 185.16609999999855
            },
            {
              "signAndReadMs": 34.68209999999817,
              "submitToCommitMs": 131.52809999999954,
              "receiptIntervalMs": 166.21050000000105
            },
            {
              "signAndReadMs": 32.17189999999755,
              "submitToCommitMs": 115.4220000000023,
              "receiptIntervalMs": 147.59419999999955
            },
            {
              "signAndReadMs": 31.713300000003073,
              "submitToCommitMs": 100.89749999999913,
              "receiptIntervalMs": 132.6111000000019
            }
          ]
        },
        {
          "elapsedMs": 639.0701000000008,
          "tps": 6.259,
          "creditsPerSecond": 12818.625,
          "bodyBytes": 1749324,
          "split": [
            {
              "signAndReadMs": 29.637399999999616,
              "submitToCommitMs": 154.92599999999948,
              "receiptIntervalMs": 184.5636999999988
            },
            {
              "signAndReadMs": 35.15989999999874,
              "submitToCommitMs": 123.03089999999793,
              "receiptIntervalMs": 158.1911
            },
            {
              "signAndReadMs": 33.48879999999917,
              "submitToCommitMs": 113.97759999999835,
              "receiptIntervalMs": 147.46669999999722
            },
            {
              "signAndReadMs": 32.677199999998265,
              "submitToCommitMs": 116.1684000000023,
              "receiptIntervalMs": 148.84590000000026
            }
          ]
        }
      ]
    },
    "pinnedPayout": {
      "mode": "pinnedPayout",
      "batch": 2,
      "blocks": 4,
      "recipients": 2048,
      "transactions": 8,
      "credits": 16384,
      "medianTPS": 7.023,
      "medianCreditsPerSecond": 14382.916,
      "p95ReceiptIntervalMs": 310.93079999999827,
      "runs": [
        {
          "elapsedMs": 1155.7842999999993,
          "tps": 6.922,
          "creditsPerSecond": 14175.655,
          "bodyBytes": 2666660,
          "split": [
            {
              "receiptIntervalMs": 292.4555999999975
            },
            {
              "receiptIntervalMs": 304.08270000000266
            },
            {
              "receiptIntervalMs": 279.6396999999997
            },
            {
              "receiptIntervalMs": 279.60479999999734
            }
          ]
        },
        {
          "elapsedMs": 1138.8857000000025,
          "tps": 7.024,
          "creditsPerSecond": 14385.992,
          "bodyBytes": 2666660,
          "split": [
            {
              "receiptIntervalMs": 279.7489000000023
            },
            {
              "receiptIntervalMs": 310.93079999999827
            },
            {
              "receiptIntervalMs": 274.2486000000026
            },
            {
              "receiptIntervalMs": 273.9547999999995
            }
          ]
        },
        {
          "elapsedMs": 1139.1291999999994,
          "tps": 7.023,
          "creditsPerSecond": 14382.916,
          "bodyBytes": 2666660,
          "split": [
            {
              "receiptIntervalMs": 279.83699999999953
            },
            {
              "receiptIntervalMs": 304.38590000000113
            },
            {
              "receiptIntervalMs": 272.78489999999874
            },
            {
              "receiptIntervalMs": 282.1189000000013
            }
          ]
        }
      ]
    }
  },
  "sustained": [
    {
      "version": "0.11.0",
      "capturedAt": "2026-12-28T12:37:30.308Z",
      "cpu": "AMD Ryzen 5 7500X3D 6-Core Processor",
      "node": "v24.21.0",
      "signingThreads": "8",
      "dedicatedRPC": false,
      "rpcThreads": "8",
      "scope": "One sender, 256 rotating recipients, four local validators. Includes signing, HTTP and commit. Excludes setup, faucet and final replay. Draft sizes count proposal payloads to three peers before framing and TLS.",
      "suite": 4,
      "physicalHosts": 1,
      "validators": 4,
      "batchSize": 48,
      "blocksPerStream": 32,
      "blocks": 160,
      "payments": 7680,
      "votes": 640,
      "elapsedMs": 71396.6891,
      "tps": 107.5680132623965,
      "p95ReceiptIntervalMs": 515.3278,
      "blockJsonBytes": 457127684,
      "compactDrafts": 480,
      "compactBytes": 911656170,
      "jsonDraftBytes": 1271474250,
      "verified": true
    },
    {
      "version": "0.11.0",
      "capturedAt": "2026-12-28T12:35:59.786Z",
      "cpu": "AMD Ryzen 5 7500X3D 6-Core Processor",
      "node": "v24.21.0",
      "signingThreads": "8",
      "dedicatedRPC": true,
      "rpcThreads": "3",
      "scope": "One sender, 256 rotating recipients, four local validators. Includes signing, HTTP and commit. Excludes setup, faucet and final replay. Draft sizes count proposal payloads to three peers before framing and TLS.",
      "suite": 4,
      "physicalHosts": 1,
      "validators": 4,
      "batchSize": 48,
      "blocksPerStream": 32,
      "blocks": 128,
      "payments": 6144,
      "votes": 512,
      "elapsedMs": 61557.8784,
      "tps": 99.8085080203154,
      "p95ReceiptIntervalMs": 908.6929999999993,
      "blockJsonBytes": 365701884,
      "compactDrafts": 384,
      "compactBytes": 729324210,
      "jsonDraftBytes": 1017178674,
      "verified": true
    }
  ],
  "throughput": {
    "version": "0.5.0",
    "baseline": {
      "sha256": "12c33ff93ab6c77413b400c8e64ba8907cd941f6beda68a7ed145718ae2a3ce3",
      "capturedAt": "2026-12-28T05:28:21.150Z",
      "tps": 295.956
    },
    "workload": "One machine. Each fresh run uses four validator processes, 24 blocks and four sender wallets. The measured clock spans the first signature through the final certified block. Pipelining overlaps signing of the next batch with current consensus. All votes, nonces, unique transaction IDs and balances checked after timing.",
    "excludes": "Startup, warmup, HTTP routing, wide-area links, post-run checks and web UI",
    "featured": {
      "size": 256,
      "pipeline": true,
      "rounds": 24,
      "count": 6144,
      "tps": 1743.246,
      "p95": 342.008,
      "ms": 3524.459,
      "trials": [
        1105.082,
        1769.112,
        1743.246
      ],
      "capturedAt": "2026-12-28T06:25:12.428Z"
    },
    "results": [
      {
        "size": 32,
        "pipeline": false,
        "rounds": 24,
        "count": 768,
        "tps": 989.682,
        "p95": 40.604,
        "ms": 776.007,
        "trials": [
          989.682,
          990.932,
          808.984
        ],
        "capturedAt": "2026-12-28T06:24:36.277Z"
      },
      {
        "size": 32,
        "pipeline": true,
        "rounds": 24,
        "count": 768,
        "tps": 1152.858,
        "p95": 69.498,
        "ms": 666.171,
        "trials": [
          1152.858,
          1171.906,
          1059.817
        ],
        "capturedAt": "2026-12-28T06:24:39.660Z"
      },
      {
        "size": 64,
        "pipeline": true,
        "rounds": 24,
        "count": 1536,
        "tps": 1459.954,
        "p95": 100.916,
        "ms": 1052.088,
        "trials": [
          1459.954,
          1273.998,
          1507.923
        ],
        "capturedAt": "2026-12-28T06:24:43.086Z"
      },
      {
        "size": 128,
        "pipeline": true,
        "rounds": 24,
        "count": 3072,
        "tps": 864.986,
        "p95": 346.743,
        "ms": 3551.504,
        "trials": [
          905.762,
          864.986,
          827.516
        ],
        "capturedAt": "2026-12-28T06:24:53.947Z"
      },
      {
        "size": 256,
        "pipeline": true,
        "rounds": 24,
        "count": 6144,
        "tps": 1743.246,
        "p95": 342.008,
        "ms": 3524.459,
        "trials": [
          1105.082,
          1769.112,
          1743.246
        ],
        "capturedAt": "2026-12-28T06:25:12.428Z"
      }
    ],
    "transactions": 36864
  },
  "servers": {
    "version": "0.9.0",
    "capturedAt": "2026-12-28T10:47:29.629Z",
    "scope": "Permissioned loopback, four separately initialized servers on one machine",
    "environment": {
      "node": "v24.21.0",
      "openssl": "3.5.8",
      "system": "win32 10.0.26300",
      "cpu": "AMD Ryzen 5 7500X3D 6-Core Processor           ",
      "logicalCores": 12,
      "memoryGiB": 15.104
    },
    "servers": 4,
    "physicalHosts": 1,
    "links": 6,
    "quorum": 3,
    "ceremony": {
      "validatorSuite": 4,
      "identity": "ML-DSA-65 + SLH-DSA-SHA2-192f",
      "signedApprovals": 4,
      "encryptedKeys": 4,
      "encryptedKemKeys": 4,
      "passwordKdf": "scrypt",
      "cipher": "AES-256-GCM",
      "noSharedRuntimeDirectory": true,
      "publicExchangeRemoved": true,
      "staticLoopbackEndpoints": 8,
      "configurationPin": "a5e906dadc433e4bb5c3efe75311d41958b34dc7052c56562ac72f723986e029"
    },
    "endpointPolicy": {
      "scope": "loopback",
      "apiHost": "127.0.0.1",
      "peerHost": "127.0.0.1",
      "wrongModeRejected": true,
      "signedPeerAddresses": false,
      "explicitPrivatePinTested": false,
      "physicalNetworkTested": false
    },
    "transport": {
      "protocol": "TLSv1.3",
      "group": "X25519MLKEM768",
      "cipher": "TLS_CHACHA20_POLY1305_SHA256",
      "authentication": "ML-DSA-65 + SLH-DSA-SHA2-192f",
      "linkBootstrap": "ML-KEM-768",
      "perConnectionPsk": "HKDF-SHA256",
      "qkd": false
    },
    "recovery": {
      "stoppedLeader": 2,
      "fallbackLeader": 3,
      "abruptLoss": true,
      "missingBlocksPulled": 1,
      "votesDuringOutage": 3,
      "matchingTips": 4
    },
    "workload": {
      "description": "Four payer/merchant pairs, both signatures per transfer and per vote, sequential HTTP batches with rotating ingress",
      "paymentSuite": 4,
      "voteSuite": 4,
      "signatures": "ML-DSA-65 + SLH-DSA-SHA2-192f",
      "signatureBytes": 38974,
      "maximumRequestBytes": 880697,
      "excludes": "Startup, enrollment, warm-up, failure drill, post-run verification, UI and wide-area transport",
      "warmupBatches": 2,
      "measuredBlocksByProposer": [
        2,
        2,
        1,
        1
      ]
    },
    "measurements": {
      "batches": 6,
      "paymentsPerBatch": 16,
      "finalizedDistinctPayments": 96,
      "elapsedMs": 1531.172,
      "endToEndTps": 62.697,
      "commitOnlyTps": 131.616,
      "p95BatchMs": 279.94,
      "p95SigningMs": 138.202,
      "p95CommitMs": 142.57,
      "timedBatches": [
        {
          "batch": 1,
          "signingMs": 135.359,
          "commitMs": 114.895,
          "totalMs": 250.254
        },
        {
          "batch": 2,
          "signingMs": 130.678,
          "commitMs": 106.243,
          "totalMs": 236.922
        },
        {
          "batch": 3,
          "signingMs": 126.691,
          "commitMs": 137.347,
          "totalMs": 264.038
        },
        {
          "batch": 4,
          "signingMs": 138.202,
          "commitMs": 124.051,
          "totalMs": 262.253
        },
        {
          "batch": 5,
          "signingMs": 137.37,
          "commitMs": 142.57,
          "totalMs": 279.94
        },
        {
          "batch": 6,
          "signingMs": 133.448,
          "commitMs": 104.286,
          "totalMs": 237.734
        }
      ]
    },
    "verified": {
      "certificateReplay": true,
      "supplyOth": 1000000000,
      "issuedOth": 200000000,
      "independentKeys": true,
      "wrongPasswordRejected": true,
      "tamperedConfigRejected": true,
      "tamperedApprovalRejected": true,
      "scopedNodeFilesystemAccess": true,
      "legacyTransactionRejected": true,
      "eachSignatureRequired": true,
      "dualSignedPayments": 133,
      "dualSignedVotes": 39,
      "crossOriginRejected": true,
      "wrongNetworkRejected": true,
      "alteredPaymentRejected": true,
      "balancesAndNonces": true,
      "distinctPayments": true,
      "height": 10,
      "tip": "763e5b261d5c4663ba653e8927858ac631f6efc7be16c2aa8a5165cfd863f91d"
    }
  },
  "readiness": {
    "version": "0.11.0",
    "scope": "Local suite 04 rehearsal only. Disposable validators, synthetic reviewers and advisory votes.",
    "capturedAt": "2026-12-28T16:59:25.218Z",
    "publicLaunch": false,
    "manifest": {
      "files": 381,
      "sha256": "7e0557635b2c17b61410a71b02907d42c66b650a828101169f0d674a890d8133",
      "reproducible": true
    },
    "genesis": {
      "supplyOTH": 1000000000,
      "premineOTH": 200000000,
      "mineableOTH": 800000000,
      "treasuryOTH": 149960000,
      "reserveOTH": 50000000,
      "bondsOTH": 40000
    },
    "approvals": {
      "reviewerSuite": 4,
      "reviewers": 4,
      "quorum": 3,
      "upgradeVotes": 4,
      "grantVotes": 3,
      "signaturesVerified": 14,
      "grantOTH": 250,
      "paidOTH": 0
    },
    "recovery": {
      "restartVerified": true,
      "quorumLossBlocked": true,
      "caughtUp": true,
      "transferPreserved": true,
      "height": 2,
      "validatorSuite": 4,
      "encryptedValidators": 4,
      "transferSuite": 4,
      "voteSignaturesVerified": 12,
      "certificatesVerified": 2,
      "validators": 4
    },
    "review": {
      "opened": 2,
      "resolved": 1,
      "pending": 1,
      "criticalOpen": 0,
      "highOpen": 0,
      "bountyPaidOTH": 0,
      "backlog": [
        {
          "id": "R-2",
          "severity": "low",
          "status": "retest"
        }
      ]
    },
    "blockers": [
      "Independent protocol and wallet reviews remain unverified.",
      "Multi-host fault tolerance and operator independence remain unverified.",
      "Public genesis, funding and upgrade authority remain unapproved.",
      "This local toolkit cannot authorize a public deployment."
    ],
    "localPassed": true
  },
  "date": "2026-12-28",
  "cpu": "AMD Ryzen 5 7500X3D 6-Core Processor",
  "node": "v24.21.0",
  "batch": 256,
  "rounds": 24,
  "txs": 6144,
  "tps": 1743.246,
  "elapsed": 3524.459,
  "latency": {
    "total": 6840.565,
    "mean": 285.024,
    "median": 277.926,
    "p95": 342.008,
    "max": 354.624
  },
  "serial": 6113,
  "parallel": 20438,
  "hybrid": "X25519MLKEM768",
  "transport": "TLSv1.3",
  "links": 6,
  "proposals": [
    6,
    6,
    6,
    6
  ],
  "transportDemo": "X25519MLKEM768",
  "screenChecks": 160
};
