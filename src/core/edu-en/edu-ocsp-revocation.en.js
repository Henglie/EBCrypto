/*
 * edu-ocsp-revocation.en.js — English edu card for OCSP parsing & certificate revocation check.
 */
export default {
  "ocspParse": {
    "what": "OCSP message and PCAP traffic parser — auto-detects and decodes ASN.1 DER/PEM/Hex/Base64 `OCSPRequest` and `OCSPResponse` structures per RFC 6960, RFC 5280, and GM/T 0015-2021, and extracts plaintext HTTP/1.x `application/ocsp-request`, `application/ocsp-response`, and `GET` Base64-URL requests from PCAP/PCAPNG captures (explicitly noting that encrypted HTTPS/TLS streams cannot be parsed without decryption).",
    "principle": "**1. OCSP Protocol & ASN.1 Layout (RFC 6960 / GM/T 0015-2021)**: Online Certificate Status Protocol (OCSP) queries single-certificate revocation status without downloading full CRLs; GM/T 0015-2021 extends it with SM3 `CertID` digests and SM2-with-SM3 signatures.\n\n- **`OCSPRequest`**: Top-level `SEQUENCE { tbsRequest, optionalSignature? }`. Each entry in `requestList` holds a `CertID` containing `hashAlgorithm` (SHA-1 / SHA-256 / SHA-384 / SHA-512 / SM3), `issuerNameHash` (hash of the issuer's DER-encoded Subject `Name`), `issuerKeyHash` (hash of the issuer's `subjectPublicKey` bit-string bytes excluding tag, length, and unused-bits byte), and `serialNumber`. Optional `[2] requestExtensions` commonly includes the anti-replay `OCSP Nonce` (`1.3.6.1.5.5.7.48.1.2`).\n- **`OCSPResponse`**: Top-level `SEQUENCE { responseStatus, responseBytes? }`. `responseStatus` is an `ENUMERATED` code (`0=successful`, `1=malformedRequest`, `2=internalError`, `3=tryLater`, `5=sigRequired`, `6=unauthorized`); only `successful(0)` carries `id-pkix-ocsp-basic` (`1.3.6.1.5.5.7.48.1.1`) wrapping `BasicOCSPResponse`.\n- **`BasicOCSPResponse`**: Contains `tbsResponseData` (`version`, `responderID` as `byName` or `byKey` key hash, `producedAt`, `SingleResponse[]`, and `responseExtensions`), `signatureAlgorithm`, `signature`, and optional `[0] certs`. Each `SingleResponse` reports `certStatus` (`good`, `revoked` with `revocationTime` and RFC 5280 §5.3.1 `CRLReason`, or `unknown`) and the `thisUpdate` / `nextUpdate` freshness window.\n\n**2. Plaintext HTTP OCSP Extraction from PCAP/PCAPNG (RFC 6960 §A.1)**: Reassembles TCP 5-tuple streams by sequence number, parses HTTP/1.x messages (`Content-Length`, `Transfer-Encoding: chunked`, `gzip`/`deflate`), and extracts `POST application/ocsp-request`, `GET /.../<url-encoded-base64>`, and `HTTP` `application/ocsp-response` payloads. Any encrypted TLS/HTTPS stream is explicitly flagged as unreadable without session decryption.",
    "usage": "Input: drop a `.der`, `.req`, `.ors`, `.pcap`, or `.pcapng` file, or paste Hex, Base64/Base64URL, or OCSP PEM text.\n\n- For standalone OCSP messages, the tool prints all parsed ASN.1 fields and provides the raw `.der` artifact for download.\n- For PCAP/PCAPNG captures, it lists every extracted plaintext OCSP request/response with downloadable `ocsp_*.der` files and reports any detected encrypted HTTPS/TLS streams.",
    "examples": [
      {
        "in": "OpenSSL RSA-SHA256 OCSPResponse DER (Base64/Hex with Nonce and revoked keyCompromise status)",
        "out": "Response Status   : successful (0x0)",
        "desc": "Parse a standard OCSP revocation response with Nonce and CRLReason",
        "run": {
          "dir": "run",
          "inputHex": "308201550a0100a082014e3082014a06092b06010505073001010482013b308201373081dda1223020311e301c06035504030c1553796e74686574696320534d3220526f6f74204341180f32303236313230353038353833345a308180307e3056300c06082a811ccf55018311050004203e1230c93c097d13c51f7051e9d769c7951bc18bf90d03a4360a170a34a7e35a04201334a6004a208f26043857c7f25b0141a52efc78f5c5f70d788cc5649e69834b020220018000180f32303236313230353038353833345aa011180f32303236313231323038353833345aa1233021301f06092b060105050730010204120410fc7d5052e9e375b4efab60f694c6ce8c300a06082a811ccf550183750349003046022100b58661ea3e2642223856378896e0e44adeefd535e437d6a2530822546e7068d6022100b74b75cd27d845700007f94e74268b404d48ca1924689af631e559c5e49661fe",
          "params": {},
          "match": "contains"
        }
      },
      {
        "in": "GM/T 0015-2021 SM2-with-SM3 OCSPRequest / OCSPResponse (SM3 CertID)",
        "out": "Hash Algorithm  : SM3 (1.2.156.10197.1.401)",
        "desc": "Inspect SM3 CertID and SM2-signed OCSP structures",
        "run": {
          "dir": "run",
          "inputHex": "308184308181305a30583056300c06082a811ccf55018311050004203e1230c93c097d13c51f7051e9d769c7951bc18bf90d03a4360a170a34a7e35a04201334a6004a208f26043857c7f25b0141a52efc78f5c5f70d788cc5649e69834b02022001a2233021301f06092b060105050730010204120410fc7d5052e9e375b4efab60f694c6ce8c",
          "params": {},
          "match": "contains"
        }
      },
      {
        "in": "PCAP capture containing plaintext HTTP POST/GET OCSP plus an encrypted HTTPS TLS flow",
        "out": "Encrypted HTTPS/TLS streams cannot be parsed without decryption.",
        "desc": "Traffic forensics with explicit HTTPS encryption boundary notice",
        "run": {
          "dir": "run",
          "inputHex": "d4c3b2a1020004000000000000000000ffff00000100000080c4136b00000000360000003600000002000000000202000000000108004500002800014000400624c30a0101020a010109d6d801bb000004d2000000005002ffffbc70000080c4136be8030000360000003600000002000000000102000000000208004500002800014000400624c30a0101090a01010201bbd6d80000162e000004d35012ffffa631000080c4136bd0070000360000003600000002000000000202000000000108004500002800014000400624c30a0101020a010109d6d801bb000004d30000162f5010ffffa632000080c4136bb80b0000640000006400000002000000000202000000000108004500005600014000400624950a0101020a010109d6d801bb000004d30000162f5018ffff914a0000160301002a010000260303aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa00000080c4136ba00f0000640000006400000002000000000102000000000208004500005600014000400624950a0101090a01010201bbd6d80000162f000005015018ffffba9e0000160303001402bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb1703030010cccccccccccccccccccccccccccccccc80c4136b88130000360000003600000002000000000202000000000108004500002800014000400624c30a0101020a010109d6d801bb000005010000165d5011ffffa5d50000",
          "params": {},
          "match": "contains"
        }
      }
    ],
    "formulas": [
      {
        "tex": "\\mathrm{issuerNameHash} = H(\\mathrm{DER}(\\mathrm{Subject}_{\\mathrm{CA}})), \\qquad \\mathrm{issuerKeyHash} = H(\\mathrm{SubjectPublicKeyBits}_{\\mathrm{CA}})",
        "caption": "RFC 6960 / GM/T 0015 CertID hash computation (H in SHA-1 / SHA-256 / SM3)"
      },
      {
        "tex": "\\mathrm{KeyHash}_{\\mathrm{byKey}} = \\mathrm{SHA1}(\\mathrm{SubjectPublicKeyBits}_{\\mathrm{Responder}})",
        "caption": "RFC 6960 §4.2.1 ResponderID.byKey digest (excluding BIT STRING tag, length, and unused-bits byte)"
      }
    ],
    "tips": [
      "`issuerKeyHash` hashes only the raw `BIT STRING` value bytes of `subjectPublicKey` (after skipping the leading `0x00` unused-bits octet), not the outer `SubjectPublicKeyInfo` `SEQUENCE`.",
      "RFC 8954 wraps the OCSP Nonce inside an inner DER `OCTET STRING` within `extnValue`, whereas legacy responders may place raw nonce bytes directly; the parser handles both.",
      "HTTPS OCSP traffic protected by TLS 1.2/1.3 cannot be decoded from a raw capture without TLS decryption keys."
    ],
    "aka": [
      "OCSP parse",
      "OCSP parser",
      "OCSPRequest",
      "OCSPResponse",
      "BasicOCSPResponse",
      "PCAP OCSP extract",
      "RFC 6960",
      "GM/T 0015",
      "GM/T 0015-2021",
      "CertID",
      "OCSP Nonce",
      "ocspParse",
      "OCSP 报文解析",
      "OCSP 流量提取"
    ]
  },
  "certRevocationCheck": {
    "what": "X.509 certificate revocation verifier (CRL & OCSP) — defaults to 100% offline verification per RFC 6960, RFC 5280, and GM/T 0015-2021, validating offline CRL signatures/revocations and offline `OCSPResponse` signatures (RSA / ECDSA / Ed25519 / SM2-with-SM3), responder authorization, `CertID`, and freshness; online OCSP queries are disabled by default and strictly require explicit user consent via the network confirmation modal.",
    "principle": "**1. Dual Offline Revocation Verification (RFC 5280 / RFC 6960 / GM/T 0015-2021)**:\n- **Offline CRL Path (RFC 5280 §5)**: Verifies the CA signature over the raw `tbsCertList` DER slice and checks whether the target certificate's serial number appears in `revokedCertificates` under matching issuer DN.\n- **Offline OCSP Path (RFC 6960 §4.2.2 / GM/T 0015-2021)**: Enforces all four cryptographic and policy checks —\n  1) **Signature Integrity**: Verifies the signature directly over the raw `tbsResponseData` DER slice (never re-encoded) supporting RSA PKCS#1 v1.5, ECDSA P-256/384/521, Ed25519, and SM2-with-SM3 (trying GM/T 0009 default ID `\"1234567812345678\"` and OpenSSL 3 empty ID);\n  2) **Responder Authorization (RFC 6960 §4.2.2.2)**: The signing certificate must be either the target `issuerCert` itself OR a delegated responder certificate **directly signed by `issuerCert`**, valid at `at`, and carrying ExtendedKeyUsage `id-kp-OCSPSigning` (`1.3.6.1.5.5.7.3.9`) — otherwise rejected as `UNAUTHORIZED_RESPONDER`;\n  3) **`CertID` Binding**: Recomputes `issuerNameHash` and `issuerKeyHash` using the response's declared hash OID and matches `serialNumber` against the target leaf and issuer certificates;\n  4) **Freshness Window**: Enforces $t_{\\mathrm{thisUpdate}} \\le t_{\\mathrm{at}} \\le t_{\\mathrm{nextUpdate}}$ (`OCSP_EXPIRED` / `OCSP_NOT_YET_VALID`).\n\n**2. Zero-Silent-Network Consent Boundary**: Runs strictly offline by default — even when the leaf certificate carries an AIA `id-ad-ocsp` (`1.3.6.1.5.5.7.48.1`) URL. Only when `online` is explicitly enabled AND an injected `confirmNetwork(reqInfo)` callback returns `true` does it issue an HTTP `POST application/ocsp-request` and verify the response; missing callbacks fail closed with `EBCTF_NETWORK_CONSENT_REQUIRED` and declined prompts fail closed with `EBCTF_NETWORK_CONSENT_DENIED`.",
    "usage": "Input: supply the leaf X.509 certificate (PEM, DER Hex, or drop a file; multi-cert PEM chains automatically supply the second cert as issuer if `issuerCert` is omitted).\n\nParameters —\n- `issuerCert`: Issuing CA certificate (PEM or DER Hex).\n- `crl`: Optional offline X.509 CRL (PEM or DER Hex).\n- `ocspResponse`: Optional offline `OCSPResponse` (Base64 / Hex / PEM).\n- `ocspUrl`: Optional OCSP responder URL (if empty in online mode, uses leaf AIA `id-ad-ocsp` URL).\n- `hashAlg`: Hash algorithm used when building online `CertID` requests (`sha256` / `sm3` / `sha1` / `sha384` / `sha512`).\n- `at`: Verification timestamp (ISO 8601 or 10/13-digit epoch; empty = current time).\n- `sm2Id`: SM2 distinguishing ID $ID_A$ (`auto` tries GM/T 0009 default then empty ID).\n- `online`: Enable online OCSP query (disabled by default; requires explicit network consent confirmation).",
    "examples": [
      {
        "in": "RSA or SM2 leaf certificate + issuer CA + offline OCSPResponse (good)",
        "param": "issuerCert=<CA PEM>, ocspResponse=<Base64/Hex>, at=2026-12-05T12:00:00Z",
        "out": "Revocation Status : good",
        "desc": "Offline verification of valid RSA or SM2-with-SM3 OCSP response",
        "run": {
          "dir": "run",
          "inputHex": "2d2d2d2d2d424547494e2043455254494649434154452d2d2d2d2d0d0a4d4949434254434341617567417749424167494349414577436759494b6f45637a31554267335577494445654d427747413155454177775655336c756447686c0d0a64476c6a49464e4e4d6942536232393049454e424d423458445449324d5449774e5441344e54677a4d6c6f5844544d324d5449774d6a41344e54677a4d6c6f770d0a494445654d42774741315545417777565a3239765a43317a625449755a586868625842735a5335305a584e304d466b77457759484b6f5a497a6a3043415159490d0a4b6f45637a31554267693044516741455454695a6d72736c2f716e67364e424f796463484f6e626138556f47454d47454671765a50486a71437975583234652b0d0a794246542f775752775a442b3647456164444376672b4961514f3362365a54326c706d7a65714f42314443423054414d42674e5648524d4241663845416a41410d0a4d41344741315564447745422f775145417749486744416442674e564851344546675155467a34444b517762636c4948396b324b712b702f7a544f516e796f770d0a487759445652306a42426777466f4155474c4b625035546b63383244714d537779474437504234664d353477504159494b77594242515548415145454d4441750d0a4d4377474343734741515546427a41426869426f644852774f6938765a32307462324e7a6343356c654746746347786c4c6e526c6333517662324e7a6344417a0d0a42674e56485238454c4441714d4369674a71416b68694a6f644852774f6938765a32307459334a734c6d563459573177624755756447567a6443397a625449750d0a59334a734d416f4743437142484d395641594e31413067414d455543494158656b31556d4862446554642f516d3946624c50394c4144636973324d5a345a63760d0a6931436c4231416f416945417374363552636a354c794871776c544250644b424366557169714f64385170365061745943424b5979636f3d0d0a2d2d2d2d2d454e442043455254494649434154452d2d2d2d2d0d0a",
          "params": {
            "issuerCert": "-----BEGIN CERTIFICATE-----\r\nMIIBhDCCASqgAwIBAgIUOS7FKLgU5o0k2VEBv+Pi1uI4RcAwCgYIKoEcz1UBg3Uw\r\nIDEeMBwGA1UEAwwVU3ludGhldGljIFNNMiBSb290IENBMB4XDTI2MTIwNTA4NTgz\r\nMloXDTM2MTIwMjA4NTgzMlowIDEeMBwGA1UEAwwVU3ludGhldGljIFNNMiBSb290\r\nIENBMFkwEwYHKoZIzj0CAQYIKoEcz1UBgi0DQgAEoxMdNBslAPVWbzXzxMBBnUSq\r\nKJ+uv8fMt9tvEAUHo69VWw4LwtlK/NcTzc6GrZ5LbLKGAcW0kLtPnr6xMZ4kqqNC\r\nMEAwDwYDVR0TAQH/BAUwAwEB/zAOBgNVHQ8BAf8EBAMCAQYwHQYDVR0OBBYEFBiy\r\nmz+U5HPNg6jEsMhg+zweHzOeMAoGCCqBHM9VAYN1A0gAMEUCIHirnv/BBOqgzft8\r\n45RBtTSxtTWMSgBT6XmO8/uMdSQ7AiEAhw66jhlem/R98oa1kWot2pyC2tx2y3+q\r\n3HpcW4xR5dQ=\r\n-----END CERTIFICATE-----\r\n",
            "ocspResponse": "308201550a0100a082014e3082014a06092b06010505073001010482013b308201373081dda1223020311e301c06035504030c1553796e74686574696320534d3220526f6f74204341180f32303236313230353038353833345a308180307e3056300c06082a811ccf55018311050004203e1230c93c097d13c51f7051e9d769c7951bc18bf90d03a4360a170a34a7e35a04201334a6004a208f26043857c7f25b0141a52efc78f5c5f70d788cc5649e69834b020220018000180f32303236313230353038353833345aa011180f32303236313231323038353833345aa1233021301f06092b060105050730010204120410fc7d5052e9e375b4efab60f694c6ce8c300a06082a811ccf550183750349003046022100b58661ea3e2642223856378896e0e44adeefd535e437d6a2530822546e7068d6022100b74b75cd27d845700007f94e74268b404d48ca1924689af631e559c5e49661fe",
            "at": "2026-06-01T00:00:00Z"
          },
          "match": "contains"
        }
      },
      {
        "in": "Revoked certificate + matching offline CRL or OCSPResponse (revoked)",
        "param": "issuerCert=<CA PEM>, crl=<CRL PEM> or ocspResponse=<Revoked Resp>",
        "out": "Revocation Status : revoked",
        "desc": "Detect certificate revocation via CRL or OCSP",
        "run": {
          "dir": "run",
          "inputHex": "2d2d2d2d2d424547494e2043455254494649434154452d2d2d2d2d0d0a4d494943427a434341613667417749424167494349414977436759494b6f45637a31554267335577494445654d427747413155454177775655336c756447686c0d0a64476c6a49464e4e4d6942536232393049454e424d423458445449324d5449774e5441344e54677a4d6c6f5844544d324d5449774d6a41344e54677a4d6c6f770d0a497a45684d4238474131554541777759636d56326232746c5a43317a625449755a586868625842735a5335305a584e304d466b77457759484b6f5a497a6a30430d0a415159494b6f45637a3155426769304451674145465a3036664f506e4c333955685445737a54596a5a56466e7353434e69704870562b6577587a6d63502b7a450d0a6f43484b624a576f4b3668316f6e6d504453493262644d756152755868653241435232562f5948764c714f42314443423054414d42674e5648524d42416638450d0a416a41414d41344741315564447745422f775145417749486744416442674e5648513445466751554c392b6353536a46532f4f5835467a6d684b6a2b4b5337730d0a43796b77487759445652306a42426777466f4155474c4b625035546b63383244714d537779474437504234664d353477504159494b77594242515548415145450d0a4d4441754d4377474343734741515546427a41426869426f644852774f6938765a32307462324e7a6343356c654746746347786c4c6e526c6333517662324e7a0d0a6344417a42674e56485238454c4441714d4369674a71416b68694a6f644852774f6938765a32307459334a734c6d563459573177624755756447567a6443397a0d0a6254497559334a734d416f4743437142484d395641594e31413063414d4551434947334c5550366b325174504331386e45467a7a39386337566d4957585348660d0a7a644e6c5a7559674e676c644169422b634b5433707148666c41617962392f38504647466b566950616d714e4a37506e356a62592b2f793549673d3d0d0a2d2d2d2d2d454e442043455254494649434154452d2d2d2d2d0d0a",
          "params": {
            "issuerCert": "-----BEGIN CERTIFICATE-----\r\nMIIBhDCCASqgAwIBAgIUOS7FKLgU5o0k2VEBv+Pi1uI4RcAwCgYIKoEcz1UBg3Uw\r\nIDEeMBwGA1UEAwwVU3ludGhldGljIFNNMiBSb290IENBMB4XDTI2MTIwNTA4NTgz\r\nMloXDTM2MTIwMjA4NTgzMlowIDEeMBwGA1UEAwwVU3ludGhldGljIFNNMiBSb290\r\nIENBMFkwEwYHKoZIzj0CAQYIKoEcz1UBgi0DQgAEoxMdNBslAPVWbzXzxMBBnUSq\r\nKJ+uv8fMt9tvEAUHo69VWw4LwtlK/NcTzc6GrZ5LbLKGAcW0kLtPnr6xMZ4kqqNC\r\nMEAwDwYDVR0TAQH/BAUwAwEB/zAOBgNVHQ8BAf8EBAMCAQYwHQYDVR0OBBYEFBiy\r\nmz+U5HPNg6jEsMhg+zweHzOeMAoGCCqBHM9VAYN1A0gAMEUCIHirnv/BBOqgzft8\r\n45RBtTSxtTWMSgBT6XmO8/uMdSQ7AiEAhw66jhlem/R98oa1kWot2pyC2tx2y3+q\r\n3HpcW4xR5dQ=\r\n-----END CERTIFICATE-----\r\n",
            "crl": "-----BEGIN X509 CRL-----\r\nMIHdMIGEAgEBMAoGCCqBHM9VAYN1MCAxHjAcBgNVBAMMFVN5bnRoZXRpYyBTTTIg\r\nUm9vdCBDQRcNMjYxMjA1MDg1ODMzWhcNMjYxMjEyMDg1ODMzWjAjMCECAiACFw0y\r\nNjEyMDExMjAwMDBaMAwwCgYDVR0VBAMKAQKgDjAMMAoGA1UdFAQDAgEBMAoGCCqB\r\nHM9VAYN1A0gAMEUCIAy0z/+IjR6N+zXGb7f+LY+lyP9FmSyf/t9JFqj+fVRaAiEA\r\n5hOoLnoHju59kcAAYhlTeHR6tKLtfCoQYGGg+i5CxoU=\r\n-----END X509 CRL-----\r\n",
            "at": "2026-06-01T00:00:00Z"
          },
          "match": "contains"
        }
      },
      {
        "in": "OCSPResponse signed by cert lacking id-kp-OCSPSigning EKU or with 1-byte tampered tbsResponseData",
        "param": "issuerCert=<CA PEM>, ocspResponse=<Tampered/Unauthorized Resp>",
        "out": "OCSP_SIGNATURE_INVALID",
        "desc": "Reject unauthorized delegated responders and tampered responses",
        "run": {
          "dir": "run",
          "inputHex": "2d2d2d2d2d424547494e2043455254494649434154452d2d2d2d2d0d0a4d4949434254434341617567417749424167494349414577436759494b6f45637a31554267335577494445654d427747413155454177775655336c756447686c0d0a64476c6a49464e4e4d6942536232393049454e424d423458445449324d5449774e5441344e54677a4d6c6f5844544d324d5449774d6a41344e54677a4d6c6f770d0a494445654d42774741315545417777565a3239765a43317a625449755a586868625842735a5335305a584e304d466b77457759484b6f5a497a6a3043415159490d0a4b6f45637a31554267693044516741455454695a6d72736c2f716e67364e424f796463484f6e626138556f47454d47454671765a50486a71437975583234652b0d0a794246542f775752775a442b3647456164444376672b4961514f3362365a54326c706d7a65714f42314443423054414d42674e5648524d4241663845416a41410d0a4d41344741315564447745422f775145417749486744416442674e564851344546675155467a34444b517762636c4948396b324b712b702f7a544f516e796f770d0a487759445652306a42426777466f4155474c4b625035546b63383244714d537779474437504234664d353477504159494b77594242515548415145454d4441750d0a4d4377474343734741515546427a41426869426f644852774f6938765a32307462324e7a6343356c654746746347786c4c6e526c6333517662324e7a6344417a0d0a42674e56485238454c4441714d4369674a71416b68694a6f644852774f6938765a32307459334a734c6d563459573177624755756447567a6443397a625449750d0a59334a734d416f4743437142484d395641594e31413067414d455543494158656b31556d4862446554642f516d3946624c50394c4144636973324d5a345a63760d0a6931436c4231416f416945417374363552636a354c794871776c544250644b424366557169714f64385170365061745943424b5979636f3d0d0a2d2d2d2d2d454e442043455254494649434154452d2d2d2d2d0d0a",
          "params": {
            "issuerCert": "-----BEGIN CERTIFICATE-----\r\nMIIBhDCCASqgAwIBAgIUOS7FKLgU5o0k2VEBv+Pi1uI4RcAwCgYIKoEcz1UBg3Uw\r\nIDEeMBwGA1UEAwwVU3ludGhldGljIFNNMiBSb290IENBMB4XDTI2MTIwNTA4NTgz\r\nMloXDTM2MTIwMjA4NTgzMlowIDEeMBwGA1UEAwwVU3ludGhldGljIFNNMiBSb290\r\nIENBMFkwEwYHKoZIzj0CAQYIKoEcz1UBgi0DQgAEoxMdNBslAPVWbzXzxMBBnUSq\r\nKJ+uv8fMt9tvEAUHo69VWw4LwtlK/NcTzc6GrZ5LbLKGAcW0kLtPnr6xMZ4kqqNC\r\nMEAwDwYDVR0TAQH/BAUwAwEB/zAOBgNVHQ8BAf8EBAMCAQYwHQYDVR0OBBYEFBiy\r\nmz+U5HPNg6jEsMhg+zweHzOeMAoGCCqBHM9VAYN1A0gAMEUCIHirnv/BBOqgzft8\r\n45RBtTSxtTWMSgBT6XmO8/uMdSQ7AiEAhw66jhlem/R98oa1kWot2pyC2tx2y3+q\r\n3HpcW4xR5dQ=\r\n-----END CERTIFICATE-----\r\n",
            "ocspResponse": "308201550a0100a082014e3082014a06092b06010505073001010482013b308201373081dda1223020311e301c06035504030c1553796e74686574696320534d3220526f6f74204341180f32303236313230353038353833395a308180307e3056300c06082a811ccf55018311050004203e1230c93c097d13c51f7051e9d769c7951bc18bf90d03a4360a170a34a7e35a04201334a6004a208f26043857c7f25b0141a52efc78f5c5f70d788cc5649e69834b020220018000180f32303236313230353038353833345aa011180f32303236313231323038353833345aa1233021301f06092b060105050730010204120410fc7d5052e9e375b4efab60f694c6ce8c300a06082a811ccf550183750349003046022100b58661ea3e2642223856378896e0e44adeefd535e437d6a2530822546e7068d6022100b74b75cd27d845700007f94e74268b404d48ca1924689af631e559c5e49661fe",
            "at": "2026-06-01T00:00:00Z"
          },
          "match": "contains"
        }
      }
    ],
    "formulas": [
      {
        "tex": "t_{\\mathrm{thisUpdate}} \\le t_{\\mathrm{at}} \\le t_{\\mathrm{nextUpdate}}",
        "caption": "RFC 6960 §4.2.2.1 OCSP freshness validity interval"
      },
      {
        "tex": "Z_A = \\mathrm{SM3}(\\mathrm{ENTL}_A \\parallel \\mathrm{ID}_A \\parallel a \\parallel b \\parallel x_G \\parallel y_G \\parallel x_A \\parallel y_A)",
        "caption": "GM/T 0015-2021 / GB/T 32918.2 SM2 user identity digest for OCSP response verification"
      }
    ],
    "tips": [
      "Delegated OCSP responder certificates must BOTH be directly issued by the target CA AND contain `id-kp-OCSPSigning` (`1.3.6.1.5.5.7.3.9`) in ExtendedKeyUsage.",
      "Without a trust anchor, passing checks report `Trust: UNTRUSTED` — confirming cryptographic consistency against the supplied `issuerCert` rather than trusted CA root membership.",
      "Online OCSP queries in browser environments are still subject to remote server CORS headers unless queried via a CORS-enabled responder or local relay."
    ],
    "aka": [
      "certificate revocation check",
      "OCSP verify",
      "OCSP check",
      "CRL check",
      "CRL verify",
      "OCSPSigning",
      "id-kp-OCSPSigning",
      "RFC 6960",
      "RFC 5280",
      "GM/T 0015",
      "GM/T 0015-2021",
      "certRevocationCheck",
      "证书吊销检查",
      "OCSP 验签"
    ]
  }
};
