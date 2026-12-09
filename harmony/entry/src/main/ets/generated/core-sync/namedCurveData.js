// SEC 2 v1.0 §§2–3, SEC 2 v2.0 §§2–3; RFC 5639 §§3–4.
// Parameters transcribed from the standards and checked against OpenSSL.
// Historical curves are available for compatibility; point arithmetic does not
// imply protocol, signature, key-agreement or modern security suitability.
const records = [
  {
    "id": "secp112r1",
    "aliases": [],
    "oid": "1.3.132.0.6",
    "model": "weierstrass",
    "source": "sec2-v1 §2.2.1",
    "a": "db7c2abf62e35e668076bead2088",
    "b": "659ef8ba043916eede8911702b22",
    "n": "db7c2abf62e35e7628dfac6561c5",
    "h": 1,
    "Gx": "9487239995a5ee76b55f9c2f098",
    "Gy": "a89ce5af8724c0a23e0e0ff77500",
    "p": "db7c2abf62e35e668076bead208b"
  },
  {
    "id": "secp112r2",
    "aliases": [],
    "oid": "1.3.132.0.7",
    "model": "weierstrass",
    "source": "sec2-v1 §2.2.2",
    "a": "6127c24c05f38a0aaaf65c0ef02c",
    "b": "51def1815db5ed74fcc34c85d709",
    "n": "36df0aafd8b8d7597ca10520d04b",
    "h": 4,
    "Gx": "4ba30ab5e892b4e1649dd0928643",
    "Gy": "adcd46f5882e3747def36e956e97",
    "p": "db7c2abf62e35e668076bead208b"
  },
  {
    "id": "secp128r1",
    "aliases": [],
    "oid": "1.3.132.0.28",
    "model": "weierstrass",
    "source": "sec2-v1 §2.3.1",
    "a": "fffffffdfffffffffffffffffffffffc",
    "b": "e87579c11079f43dd824993c2cee5ed3",
    "n": "fffffffe0000000075a30d1b9038a115",
    "h": 1,
    "Gx": "161ff7528b899b2d0c28607ca52c5b86",
    "Gy": "cf5ac8395bafeb13c02da292dded7a83",
    "p": "fffffffdffffffffffffffffffffffff"
  },
  {
    "id": "secp128r2",
    "aliases": [],
    "oid": "1.3.132.0.29",
    "model": "weierstrass",
    "source": "sec2-v1 §2.3.2",
    "a": "d6031998d1b3bbfebf59cc9bbff9aee1",
    "b": "5eeefca380d02919dc2c6558bb6d8a5d",
    "n": "3fffffff7fffffffbe0024720613b5a3",
    "h": 4,
    "Gx": "7b6aa5d85e572983e6fb32a7cdebc140",
    "Gy": "27b6916a894d3aee7106fe805fc34b44",
    "p": "fffffffdffffffffffffffffffffffff"
  },
  {
    "id": "secp160k1",
    "aliases": [],
    "oid": "1.3.132.0.9",
    "model": "weierstrass",
    "source": "sec2-v1 §2.4.1",
    "a": "0",
    "b": "7",
    "n": "100000000000000000001b8fa16dfab9aca16b6b3",
    "h": 1,
    "Gx": "3b4c382ce37aa192a4019e763036f4f5dd4d7ebb",
    "Gy": "938cf935318fdced6bc28286531733c3f03c4fee",
    "p": "fffffffffffffffffffffffffffffffeffffac73"
  },
  {
    "id": "secp160r1",
    "aliases": [],
    "oid": "1.3.132.0.8",
    "model": "weierstrass",
    "source": "sec2-v1 §2.4.2",
    "a": "ffffffffffffffffffffffffffffffff7ffffffc",
    "b": "1c97befc54bd7a8b65acf89f81d4d4adc565fa45",
    "n": "100000000000000000001f4c8f927aed3ca752257",
    "h": 1,
    "Gx": "4a96b5688ef573284664698968c38bb913cbfc82",
    "Gy": "23a628553168947d59dcc912042351377ac5fb32",
    "p": "ffffffffffffffffffffffffffffffff7fffffff"
  },
  {
    "id": "secp160r2",
    "aliases": [],
    "oid": "1.3.132.0.30",
    "model": "weierstrass",
    "source": "sec2-v1 §2.4.3",
    "a": "fffffffffffffffffffffffffffffffeffffac70",
    "b": "b4e134d3fb59eb8bab57274904664d5af50388ba",
    "n": "100000000000000000000351ee786a818f3a1a16b",
    "h": 1,
    "Gx": "52dcb034293a117e1f4ff11b30f7199d3144ce6d",
    "Gy": "feaffef2e331f296e071fa0df9982cfea7d43f2e",
    "p": "fffffffffffffffffffffffffffffffeffffac73"
  },
  {
    "id": "secp192k1",
    "aliases": [],
    "oid": "1.3.132.0.31",
    "model": "weierstrass",
    "source": "sec2-v2 §2.2.1",
    "a": "0",
    "b": "3",
    "n": "fffffffffffffffffffffffe26f2fc170f69466a74defd8d",
    "h": 1,
    "Gx": "db4ff10ec057e9ae26b07d0280b7f4341da5d1b1eae06c7d",
    "Gy": "9b2f2f6d9c5628a7844163d015be86344082aa88d95e2f9d",
    "p": "fffffffffffffffffffffffffffffffffffffffeffffee37"
  },
  {
    "id": "secp192r1",
    "aliases": [
      "P-192",
      "prime192v1"
    ],
    "oid": "1.2.840.10045.3.1.1",
    "model": "weierstrass",
    "source": "sec2-v2 §2.2.2",
    "a": "fffffffffffffffffffffffffffffffefffffffffffffffc",
    "b": "64210519e59c80e70fa7e9ab72243049feb8deecc146b9b1",
    "n": "ffffffffffffffffffffffff99def836146bc9b1b4d22831",
    "h": 1,
    "Gx": "188da80eb03090f67cbf20eb43a18800f4ff0afd82ff1012",
    "Gy": "7192b95ffc8da78631011ed6b24cdd573f977a11e794811",
    "p": "fffffffffffffffffffffffffffffffeffffffffffffffff"
  },
  {
    "id": "secp224k1",
    "aliases": [],
    "oid": "1.3.132.0.32",
    "model": "weierstrass",
    "source": "sec2-v2 §2.3.1",
    "a": "0",
    "b": "5",
    "n": "10000000000000000000000000001dce8d2ec6184caf0a971769fb1f7",
    "h": 1,
    "Gx": "a1455b334df099df30fc28a169a467e9e47075a90f7e650eb6b7a45c",
    "Gy": "7e089fed7fba344282cafbd6f7e319f7c0b0bd59e2ca4bdb556d61a5",
    "p": "fffffffffffffffffffffffffffffffffffffffffffffffeffffe56d"
  },
  {
    "id": "secp224r1",
    "aliases": [
      "P-224"
    ],
    "oid": "1.3.132.0.33",
    "model": "weierstrass",
    "source": "sec2-v2 §2.3.2",
    "a": "fffffffffffffffffffffffffffffffefffffffffffffffffffffffe",
    "b": "b4050a850c04b3abf54132565044b0b7d7bfd8ba270b39432355ffb4",
    "n": "ffffffffffffffffffffffffffff16a2e0b8f03e13dd29455c5c2a3d",
    "h": 1,
    "Gx": "b70e0cbd6bb4bf7f321390b94a03c1d356c21122343280d6115c1d21",
    "Gy": "bd376388b5f723fb4c22dfe6cd4375a05a07476444d5819985007e34",
    "p": "ffffffffffffffffffffffffffffffff000000000000000000000001"
  },
  {
    "id": "secp256k1",
    "aliases": [],
    "oid": "1.3.132.0.10",
    "model": "weierstrass",
    "source": "sec2-v2 §2.4.1",
    "a": "0",
    "b": "7",
    "n": "fffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141",
    "h": 1,
    "Gx": "79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798",
    "Gy": "483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8",
    "p": "fffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2f"
  },
  {
    "id": "secp256r1",
    "aliases": [
      "P-256",
      "prime256v1"
    ],
    "oid": "1.2.840.10045.3.1.7",
    "model": "weierstrass",
    "source": "sec2-v2 §2.4.2",
    "a": "ffffffff00000001000000000000000000000000fffffffffffffffffffffffc",
    "b": "5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604b",
    "n": "ffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551",
    "h": 1,
    "Gx": "6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296",
    "Gy": "4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5",
    "p": "ffffffff00000001000000000000000000000000ffffffffffffffffffffffff"
  },
  {
    "id": "secp384r1",
    "aliases": [
      "P-384"
    ],
    "oid": "1.3.132.0.34",
    "model": "weierstrass",
    "source": "sec2-v2 §2.5.1",
    "a": "fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffeffffffff0000000000000000fffffffc",
    "b": "b3312fa7e23ee7e4988e056be3f82d19181d9c6efe8141120314088f5013875ac656398d8a2ed19d2a85c8edd3ec2aef",
    "n": "ffffffffffffffffffffffffffffffffffffffffffffffffc7634d81f4372ddf581a0db248b0a77aecec196accc52973",
    "h": 1,
    "Gx": "aa87ca22be8b05378eb1c71ef320ad746e1d3b628ba79b9859f741e082542a385502f25dbf55296c3a545e3872760ab7",
    "Gy": "3617de4a96262c6f5d9e98bf9292dc29f8f41dbd289a147ce9da3113b5f0b8c00a60b1ce1d7e819d7a431d7c90ea0e5f",
    "p": "fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffeffffffff0000000000000000ffffffff"
  },
  {
    "id": "secp521r1",
    "aliases": [
      "P-521"
    ],
    "oid": "1.3.132.0.35",
    "model": "weierstrass",
    "source": "sec2-v2 §2.6.1",
    "a": "1fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffc",
    "b": "51953eb9618e1c9a1f929a21a0b68540eea2da725b99b315f3b8b489918ef109e156193951ec7e937b1652c0bd3bb1bf073573df883d2c34f1ef451fd46b503f00",
    "n": "1fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffa51868783bf2f966b7fcc0148f709a5d03bb5c9b8899c47aebb6fb71e91386409",
    "h": 1,
    "Gx": "c6858e06b70404e9cd9e3ecb662395b4429c648139053fb521f828af606b4d3dbaa14b5e77efe75928fe1dc127a2ffa8de3348b3c1856a429bf97e7e31c2e5bd66",
    "Gy": "11839296a789a3bc0045c8a5fb42c7d1bd998f54449579b446817afbd17273e662c97ee72995ef42640c550b9013fad0761353c7086a272c24088be94769fd16650",
    "p": "1ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff"
  },
  {
    "id": "sect113r1",
    "aliases": [],
    "oid": "1.3.132.0.4",
    "model": "binary",
    "source": "sec2-v1 §3.2.1",
    "a": "3088250ca6e7c7fe649ce85820f7",
    "b": "e8bee4d3e2260744188be0e9c723",
    "n": "100000000000000d9ccec8a39e56f",
    "h": 2,
    "Gx": "9d73616f35f4ab1407d73562c10f",
    "Gy": "a52830277958ee84d1315ed31886",
    "m": 113,
    "polynomial": "20000000000000000000000000201",
    "polynomial_exponents": [
      113,
      9,
      0
    ]
  },
  {
    "id": "sect113r2",
    "aliases": [],
    "oid": "1.3.132.0.5",
    "model": "binary",
    "source": "sec2-v1 §3.2.2",
    "a": "689918dbec7e5a0dd6dfc0aa55c7",
    "b": "95e9a9ec9b297bd4bf36e059184f",
    "n": "10000000000000108789b2496af93",
    "h": 2,
    "Gx": "1a57a6a7b26ca5ef52fcdb8164797",
    "Gy": "b3adc94ed1fe674c06e695baba1d",
    "m": 113,
    "polynomial": "20000000000000000000000000201",
    "polynomial_exponents": [
      113,
      9,
      0
    ]
  },
  {
    "id": "sect131r1",
    "aliases": [],
    "oid": "1.3.132.0.22",
    "model": "binary",
    "source": "sec2-v1 §3.3.1",
    "a": "7a11b09a76b562144418ff3ff8c2570b8",
    "b": "217c05610884b63b9c6c7291678f9d341",
    "n": "400000000000000023123953a9464b54d",
    "h": 2,
    "Gx": "81baf91fdf9833c40f9c181343638399",
    "Gy": "78c6e7ea38c001f73c8134b1b4ef9e150",
    "m": 131,
    "polynomial": "80000000000000000000000000000010d",
    "polynomial_exponents": [
      131,
      8,
      3,
      2,
      0
    ]
  },
  {
    "id": "sect131r2",
    "aliases": [],
    "oid": "1.3.132.0.23",
    "model": "binary",
    "source": "sec2-v1 §3.3.2",
    "a": "3e5a88919d7cafcbf415f07c2176573b2",
    "b": "4b8266a46c55657ac734ce38f018f2192",
    "n": "400000000000000016954a233049ba98f",
    "h": 2,
    "Gx": "356dcd8f2f95031ad652d23951bb366a8",
    "Gy": "648f06d867940a5366d9e265de9eb240f",
    "m": 131,
    "polynomial": "80000000000000000000000000000010d",
    "polynomial_exponents": [
      131,
      8,
      3,
      2,
      0
    ]
  },
  {
    "id": "sect163k1",
    "aliases": [
      "K-163"
    ],
    "oid": "1.3.132.0.1",
    "model": "binary",
    "source": "sec2-v2 §3.2.1",
    "a": "1",
    "b": "1",
    "n": "4000000000000000000020108a2e0cc0d99f8a5ef",
    "h": 2,
    "Gx": "2fe13c0537bbc11acaa07d793de4e6d5e5c94eee8",
    "Gy": "289070fb05d38ff58321f2e800536d538ccdaa3d9",
    "m": 163,
    "polynomial": "800000000000000000000000000000000000000c9",
    "polynomial_exponents": [
      163,
      7,
      6,
      3,
      0
    ]
  },
  {
    "id": "sect163r1",
    "aliases": [],
    "oid": "1.3.132.0.2",
    "model": "binary",
    "source": "sec2-v2 §3.2.2",
    "a": "7b6882caaefa84f9554ff8428bd88e246d2782ae2",
    "b": "713612dcddcb40aab946bda29ca91f73af958afd9",
    "n": "3ffffffffffffffffffff48aab689c29ca710279b",
    "h": 2,
    "Gx": "369979697ab43897789566789567f787a7876a654",
    "Gy": "435edb42efafb2989d51fefce3c80988f41ff883",
    "m": 163,
    "polynomial": "800000000000000000000000000000000000000c9",
    "polynomial_exponents": [
      163,
      7,
      6,
      3,
      0
    ]
  },
  {
    "id": "sect163r2",
    "aliases": [
      "B-163"
    ],
    "oid": "1.3.132.0.15",
    "model": "binary",
    "source": "sec2-v2 §3.2.3",
    "a": "1",
    "b": "20a601907b8c953ca1481eb10512f78744a3205fd",
    "n": "40000000000000000000292fe77e70c12a4234c33",
    "h": 2,
    "Gx": "3f0eba16286a2d57ea0991168d4994637e8343e36",
    "Gy": "d51fbc6c71a0094fa2cdd545b11c5c0c797324f1",
    "m": 163,
    "polynomial": "800000000000000000000000000000000000000c9",
    "polynomial_exponents": [
      163,
      7,
      6,
      3,
      0
    ]
  },
  {
    "id": "sect193r1",
    "aliases": [],
    "oid": "1.3.132.0.24",
    "model": "binary",
    "source": "sec2-v1 §3.5.1",
    "a": "17858feb7a98975169e171f77b4087de098ac8a911df7b01",
    "b": "fdfb49bfe6c3a89facadaa7a1e5bbc7cc1c2e5d831478814",
    "n": "1000000000000000000000000c7f34a778f443acc920eba49",
    "h": 2,
    "Gx": "1f481bc5f0ff84a74ad6cdf6fdef4bf6179625372d8c0c5e1",
    "Gy": "25e399f2903712ccf3ea9e3a1ad17fb0b3201b6af7ce1b05",
    "m": 193,
    "polynomial": "2000000000000000000000000000000000000000000008001",
    "polynomial_exponents": [
      193,
      15,
      0
    ]
  },
  {
    "id": "sect193r2",
    "aliases": [],
    "oid": "1.3.132.0.25",
    "model": "binary",
    "source": "sec2-v1 §3.5.2",
    "a": "163f35a5137c2ce3ea6ed8667190b0bc43ecd69977702709b",
    "b": "c9bb9e8927d4d64c377e2ab2856a5b16e3efb7f61d4316ae",
    "n": "10000000000000000000000015aab561b005413ccd4ee99d5",
    "h": 2,
    "Gx": "d9b67d192e0367c803f39e1a7e82ca14a651350aae617e8f",
    "Gy": "1ce94335607c304ac29e7defbd9ca01f596f927224cdecf6c",
    "m": 193,
    "polynomial": "2000000000000000000000000000000000000000000008001",
    "polynomial_exponents": [
      193,
      15,
      0
    ]
  },
  {
    "id": "sect233k1",
    "aliases": [
      "K-233"
    ],
    "oid": "1.3.132.0.26",
    "model": "binary",
    "source": "sec2-v2 §3.3.1",
    "a": "0",
    "b": "1",
    "n": "8000000000000000000000000000069d5bb915bcd46efb1ad5f173abdf",
    "h": 4,
    "Gx": "17232ba853a7e731af129f22ff4149563a419c26bf50a4c9d6eefad6126",
    "Gy": "1db537dece819b7f70f555a67c427a8cd9bf18aeb9b56e0c11056fae6a3",
    "m": 233,
    "polynomial": "20000000000000000000000000000000000000004000000000000000001",
    "polynomial_exponents": [
      233,
      74,
      0
    ]
  },
  {
    "id": "sect233r1",
    "aliases": [
      "B-233"
    ],
    "oid": "1.3.132.0.27",
    "model": "binary",
    "source": "sec2-v2 §3.3.2",
    "a": "1",
    "b": "66647ede6c332c7f8c0923bb58213b333b20e9ce4281fe115f7d8f90ad",
    "n": "1000000000000000000000000000013e974e72f8a6922031d2603cfe0d7",
    "h": 2,
    "Gx": "fac9dfcbac8313bb2139f1bb755fef65bc391f8b36f8f8eb7371fd558b",
    "Gy": "1006a08a41903350678e58528bebf8a0beff867a7ca36716f7e01f81052",
    "m": 233,
    "polynomial": "20000000000000000000000000000000000000004000000000000000001",
    "polynomial_exponents": [
      233,
      74,
      0
    ]
  },
  {
    "id": "sect239k1",
    "aliases": [],
    "oid": "1.3.132.0.3",
    "model": "binary",
    "source": "sec2-v2 §3.4.1",
    "a": "0",
    "b": "1",
    "n": "2000000000000000000000000000005a79fec67cb6e91f1c1da800e478a5",
    "h": 4,
    "Gx": "29a0b6a887a983e9730988a68727a8b2d126c44cc2cc7b2a6555193035dc",
    "Gy": "76310804f12e549bdb011c103089e73510acb275fc312a5dc6b76553f0ca",
    "m": 239,
    "polynomial": "800000000000000000004000000000000000000000000000000000000001",
    "polynomial_exponents": [
      239,
      158,
      0
    ]
  },
  {
    "id": "sect283k1",
    "aliases": [
      "K-283"
    ],
    "oid": "1.3.132.0.16",
    "model": "binary",
    "source": "sec2-v2 §3.5.1",
    "a": "0",
    "b": "1",
    "n": "1ffffffffffffffffffffffffffffffffffe9ae2ed07577265dff7f94451e061e163c61",
    "h": 4,
    "Gx": "503213f78ca44883f1a3b8162f188e553cd265f23c1567a16876913b0c2ac2458492836",
    "Gy": "1ccda380f1c9e318d90f95d07e5426fe87e45c0e8184698e45962364e34116177dd2259",
    "m": 283,
    "polynomial": "800000000000000000000000000000000000000000000000000000000000000000010a1",
    "polynomial_exponents": [
      283,
      12,
      7,
      5,
      0
    ]
  },
  {
    "id": "sect283r1",
    "aliases": [
      "B-283"
    ],
    "oid": "1.3.132.0.17",
    "model": "binary",
    "source": "sec2-v2 §3.5.2",
    "a": "1",
    "b": "27b680ac8b8596da5a4af8a19a0303fca97fd7645309fa2a581485af6263e313b79a2f5",
    "n": "3ffffffffffffffffffffffffffffffffffef90399660fc938a90165b042a7cefadb307",
    "h": 2,
    "Gx": "5f939258db7dd90e1934f8c70b0dfec2eed25b8557eac9c80e2e198f8cdbecd86b12053",
    "Gy": "3676854fe24141cb98fe6d4b20d02b4516ff702350eddb0826779c813f0df45be8112f4",
    "m": 283,
    "polynomial": "800000000000000000000000000000000000000000000000000000000000000000010a1",
    "polynomial_exponents": [
      283,
      12,
      7,
      5,
      0
    ]
  },
  {
    "id": "sect409k1",
    "aliases": [
      "K-409"
    ],
    "oid": "1.3.132.0.36",
    "model": "binary",
    "source": "sec2-v2 §3.6.1",
    "a": "0",
    "b": "1",
    "n": "7ffffffffffffffffffffffffffffffffffffffffffffffffffe5f83b2d4ea20400ec4557d5ed3e3e7ca5b4b5c83b8e01e5fcf",
    "h": 4,
    "Gx": "60f05f658f49c1ad3ab1890f7184210efd0987e307c84c27accfb8f9f67cc2c460189eb5aaaa62ee222eb1b35540cfe9023746",
    "Gy": "1e369050b7c4e42acba1dacbf04299c3460782f918ea427e6325165e9ea10e3da5f6c42e9c55215aa9ca27a5863ec48d8e0286b",
    "m": 409,
    "polynomial": "2000000000000000000000000000000000000000000000000000000000000000000000000000000008000000000000000000001",
    "polynomial_exponents": [
      409,
      87,
      0
    ]
  },
  {
    "id": "sect409r1",
    "aliases": [
      "B-409"
    ],
    "oid": "1.3.132.0.37",
    "model": "binary",
    "source": "sec2-v2 §3.6.2",
    "a": "1",
    "b": "21a5c2c8ee9feb5c4b9a753b7b476b7fd6422ef1f3dd674761fa99d6ac27c8a9a197b272822f6cd57a55aa4f50ae317b13545f",
    "n": "10000000000000000000000000000000000000000000000000001e2aad6a612f33307be5fa47c3c9e052f838164cd37d9a21173",
    "h": 2,
    "Gx": "15d4860d088ddb3496b0c6064756260441cde4af1771d4db01ffe5b34e59703dc255a868a1180515603aeab60794e54bb7996a7",
    "Gy": "61b1cfab6be5f32bbfa78324ed106a7636b9c5a7bd198d0158aa4f5488d08f38514f1fdf4b4f40d2181b3681c364ba0273c706",
    "m": 409,
    "polynomial": "2000000000000000000000000000000000000000000000000000000000000000000000000000000008000000000000000000001",
    "polynomial_exponents": [
      409,
      87,
      0
    ]
  },
  {
    "id": "sect571k1",
    "aliases": [
      "K-571"
    ],
    "oid": "1.3.132.0.38",
    "model": "binary",
    "source": "sec2-v2 §3.7.1",
    "a": "0",
    "b": "1",
    "n": "20000000000000000000000000000000000000000000000000000000000000000000000131850e1f19a63e4b391a8db917f4138b630d84be5d639381e91deb45cfe778f637c1001",
    "h": 4,
    "Gx": "26eb7a859923fbc82189631f8103fe4ac9ca2970012d5d46024804801841ca44370958493b205e647da304db4ceb08cbbd1ba39494776fb988b47174dca88c7e2945283a01c8972",
    "Gy": "349dc807f4fbf374f4aeade3bca95314dd58cec9f307a54ffc61efc006d8a2c9d4979c0ac44aea74fbebbb9f772aedcb620b01a7ba7af1b320430c8591984f601cd4c143ef1c7a3",
    "m": 571,
    "polynomial": "80000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000425",
    "polynomial_exponents": [
      571,
      10,
      5,
      2,
      0
    ]
  },
  {
    "id": "sect571r1",
    "aliases": [
      "B-571"
    ],
    "oid": "1.3.132.0.39",
    "model": "binary",
    "source": "sec2-v2 §3.7.2",
    "a": "1",
    "b": "2f40e7e2221f295de297117b7f3d62f5c6a97ffcb8ceff1cd6ba8ce4a9a18ad84ffabbd8efa59332be7ad6756a66e294afd185a78ff12aa520e4de739baca0c7ffeff7f2955727a",
    "n": "3ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffe661ce18ff55987308059b186823851ec7dd9ca1161de93d5174d66e8382e9bb2fe84e47",
    "h": 2,
    "Gx": "303001d34b856296c16c0d40d3cd7750a93d1d2955fa80aa5f40fc8db7b2abdbde53950f4c0d293cdd711a35b67fb1499ae60038614f1394abfa3b4c850d927e1e7769c8eec2d19",
    "Gy": "37bf27342da639b6dccfffeb73d69d78c6c27a6009cbbca1980f8533921e8a684423e43bab08a576291af8f461bb2a8b3531d2f0485c19b16e2f1516e23dd3c1a4827af1b8ac15b",
    "m": 571,
    "polynomial": "80000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000425",
    "polynomial_exponents": [
      571,
      10,
      5,
      2,
      0
    ]
  },
  {
    "id": "brainpoolP160r1",
    "aliases": [],
    "oid": "1.3.36.3.3.2.8.1.1.1",
    "model": "weierstrass",
    "source": "rfc5639 §3.1",
    "a": "340e7be2a280eb74e2be61bada745d97e8f7c300",
    "b": "1e589a8595423412134faa2dbdec95c8d8675e58",
    "n": "e95e4a5f737059dc60df5991d45029409e60fc09",
    "h": 1,
    "Gx": "bed5af16ea3f6a4f62938c4631eb5af7bdbcdbc3",
    "Gy": "1667cb477a1a8ec338f94741669c976316da6321",
    "p": "e95e4a5f737059dc60dfc7ad95b3d8139515620f"
  },
  {
    "id": "brainpoolP160t1",
    "aliases": [],
    "oid": "1.3.36.3.3.2.8.1.1.2",
    "model": "weierstrass",
    "source": "rfc5639 §3.1",
    "a": "e95e4a5f737059dc60dfc7ad95b3d8139515620c",
    "b": "7a556b6dae535b7b51ed2c4d7daa7a0b5c55f380",
    "n": "e95e4a5f737059dc60df5991d45029409e60fc09",
    "h": 1,
    "Gx": "b199b13b9b34efc1397e64baeb05acc265ff2378",
    "Gy": "add6718b7c7c1961f0991b842443772152c9e0ad",
    "p": "e95e4a5f737059dc60dfc7ad95b3d8139515620f"
  },
  {
    "id": "brainpoolP192r1",
    "aliases": [],
    "oid": "1.3.36.3.3.2.8.1.1.3",
    "model": "weierstrass",
    "source": "rfc5639 §3.2",
    "a": "6a91174076b1e0e19c39c031fe8685c1cae040e5c69a28ef",
    "b": "469a28ef7c28cca3dc721d044f4496bcca7ef4146fbf25c9",
    "n": "c302f41d932a36cda7a3462f9e9e916b5be8f1029ac4acc1",
    "h": 1,
    "Gx": "c0a0647eaab6a48753b033c56cb0f0900a2f5c4853375fd6",
    "Gy": "14b690866abd5bb88b5f4828c1490002e6773fa2fa299b8f",
    "p": "c302f41d932a36cda7a3463093d18db78fce476de1a86297"
  },
  {
    "id": "brainpoolP192t1",
    "aliases": [],
    "oid": "1.3.36.3.3.2.8.1.1.4",
    "model": "weierstrass",
    "source": "rfc5639 §3.2",
    "a": "c302f41d932a36cda7a3463093d18db78fce476de1a86294",
    "b": "13d56ffaec78681e68f9deb43b35bec2fb68542e27897b79",
    "n": "c302f41d932a36cda7a3462f9e9e916b5be8f1029ac4acc1",
    "h": 1,
    "Gx": "3ae9e58c82f63c30282e1fe7bbf43fa72c446af6f4618129",
    "Gy": "97e2c5667c2223a902ab5ca449d0084b7e5b3de7ccc01c9",
    "p": "c302f41d932a36cda7a3463093d18db78fce476de1a86297"
  },
  {
    "id": "brainpoolP224r1",
    "aliases": [],
    "oid": "1.3.36.3.3.2.8.1.1.5",
    "model": "weierstrass",
    "source": "rfc5639 §3.3",
    "a": "68a5e62ca9ce6c1c299803a6c1530b514e182ad8b0042a59cad29f43",
    "b": "2580f63ccfe44138870713b1a92369e33e2135d266dbb372386c400b",
    "n": "d7c134aa264366862a18302575d0fb98d116bc4b6ddebca3a5a7939f",
    "h": 1,
    "Gx": "d9029ad2c7e5cf4340823b2a87dc68c9e4ce3174c1e6efdee12c07d",
    "Gy": "58aa56f772c0726f24c6b89e4ecdac24354b9e99caa3f6d3761402cd",
    "p": "d7c134aa264366862a18302575d1d787b09f075797da89f57ec8c0ff"
  },
  {
    "id": "brainpoolP224t1",
    "aliases": [],
    "oid": "1.3.36.3.3.2.8.1.1.6",
    "model": "weierstrass",
    "source": "rfc5639 §3.3",
    "a": "d7c134aa264366862a18302575d1d787b09f075797da89f57ec8c0fc",
    "b": "4b337d934104cd7bef271bf60ced1ed20da14c08b3bb64f18a60888d",
    "n": "d7c134aa264366862a18302575d0fb98d116bc4b6ddebca3a5a7939f",
    "h": 1,
    "Gx": "6ab1e344ce25ff3896424e7ffe14762ecb49f8928ac0c76029b4d580",
    "Gy": "374e9f5143e568cd23f3f4d7c0d4b1e41c8cc0d1c6abd5f1a46db4c",
    "p": "d7c134aa264366862a18302575d1d787b09f075797da89f57ec8c0ff"
  },
  {
    "id": "brainpoolP256r1",
    "aliases": [],
    "oid": "1.3.36.3.3.2.8.1.1.7",
    "model": "weierstrass",
    "source": "rfc5639 §3.4",
    "a": "7d5a0975fc2c3057eef67530417affe7fb8055c126dc5c6ce94a4b44f330b5d9",
    "b": "26dc5c6ce94a4b44f330b5d9bbd77cbf958416295cf7e1ce6bccdc18ff8c07b6",
    "n": "a9fb57dba1eea9bc3e660a909d838d718c397aa3b561a6f7901e0e82974856a7",
    "h": 1,
    "Gx": "8bd2aeb9cb7e57cb2c4b482ffc81b7afb9de27e1e3bd23c23a4453bd9ace3262",
    "Gy": "547ef835c3dac4fd97f8461a14611dc9c27745132ded8e545c1d54c72f046997",
    "p": "a9fb57dba1eea9bc3e660a909d838d726e3bf623d52620282013481d1f6e5377"
  },
  {
    "id": "brainpoolP256t1",
    "aliases": [],
    "oid": "1.3.36.3.3.2.8.1.1.8",
    "model": "weierstrass",
    "source": "rfc5639 §3.4",
    "a": "a9fb57dba1eea9bc3e660a909d838d726e3bf623d52620282013481d1f6e5374",
    "b": "662c61c430d84ea4fe66a7733d0b76b7bf93ebc4af2f49256ae58101fee92b04",
    "n": "a9fb57dba1eea9bc3e660a909d838d718c397aa3b561a6f7901e0e82974856a7",
    "h": 1,
    "Gx": "a3e8eb3cc1cfe7b7732213b23a656149afa142c47aafbc2b79a191562e1305f4",
    "Gy": "2d996c823439c56d7f7b22e14644417e69bcb6de39d027001dabe8f35b25c9be",
    "p": "a9fb57dba1eea9bc3e660a909d838d726e3bf623d52620282013481d1f6e5377"
  },
  {
    "id": "brainpoolP320r1",
    "aliases": [],
    "oid": "1.3.36.3.3.2.8.1.1.9",
    "model": "weierstrass",
    "source": "rfc5639 §3.5",
    "a": "3ee30b568fbab0f883ccebd46d3f3bb8a2a73513f5eb79da66190eb085ffa9f492f375a97d860eb4",
    "b": "520883949dfdbc42d3ad198640688a6fe13f41349554b49acc31dccd884539816f5eb4ac8fb1f1a6",
    "n": "d35e472036bc4fb7e13c785ed201e065f98fcfa5b68f12a32d482ec7ee8658e98691555b44c59311",
    "h": 1,
    "Gx": "43bd7e9afb53d8b85289bcc48ee5bfe6f20137d10a087eb6e7871e2a10a599c710af8d0d39e20611",
    "Gy": "14fdd05545ec1cc8ab4093247f77275e0743ffed117182eaa9c77877aaac6ac7d35245d1692e8ee1",
    "p": "d35e472036bc4fb7e13c785ed201e065f98fcfa6f6f40def4f92b9ec7893ec28fcd412b1f1b32e27"
  },
  {
    "id": "brainpoolP320t1",
    "aliases": [],
    "oid": "1.3.36.3.3.2.8.1.1.10",
    "model": "weierstrass",
    "source": "rfc5639 §3.5",
    "a": "d35e472036bc4fb7e13c785ed201e065f98fcfa6f6f40def4f92b9ec7893ec28fcd412b1f1b32e24",
    "b": "a7f561e038eb1ed560b3d147db782013064c19f27ed27c6780aaf77fb8a547ceb5b4fef422340353",
    "n": "d35e472036bc4fb7e13c785ed201e065f98fcfa5b68f12a32d482ec7ee8658e98691555b44c59311",
    "h": 1,
    "Gx": "925be9fb01afc6fb4d3e7d4990010f813408ab106c4f09cb7ee07868cc136fff3357f624a21bed52",
    "Gy": "63ba3a7a27483ebf6671dbef7abb30ebee084e58a0b077ad42a5a0989d1ee71b1b9bc0455fb0d2c3",
    "p": "d35e472036bc4fb7e13c785ed201e065f98fcfa6f6f40def4f92b9ec7893ec28fcd412b1f1b32e27"
  },
  {
    "id": "brainpoolP384r1",
    "aliases": [],
    "oid": "1.3.36.3.3.2.8.1.1.11",
    "model": "weierstrass",
    "source": "rfc5639 §3.6",
    "a": "7bc382c63d8c150c3c72080ace05afa0c2bea28e4fb22787139165efba91f90f8aa5814a503ad4eb04a8c7dd22ce2826",
    "b": "4a8c7dd22ce28268b39b55416f0447c2fb77de107dcd2a62e880ea53eeb62d57cb4390295dbc9943ab78696fa504c11",
    "n": "8cb91e82a3386d280f5d6f7e50e641df152f7109ed5456b31f166e6cac0425a7cf3ab6af6b7fc3103b883202e9046565",
    "h": 1,
    "Gx": "1d1c64f068cf45ffa2a63a81b7c13f6b8847a3e77ef14fe3db7fcafe0cbd10e8e826e03436d646aaef87b2e247d4af1e",
    "Gy": "8abe1d7520f9c2a45cb1eb8e95cfd55262b70b29feec5864e19c054ff99129280e4646217791811142820341263c5315",
    "p": "8cb91e82a3386d280f5d6f7e50e641df152f7109ed5456b412b1da197fb71123acd3a729901d1a71874700133107ec53"
  },
  {
    "id": "brainpoolP384t1",
    "aliases": [],
    "oid": "1.3.36.3.3.2.8.1.1.12",
    "model": "weierstrass",
    "source": "rfc5639 §3.6",
    "a": "8cb91e82a3386d280f5d6f7e50e641df152f7109ed5456b412b1da197fb71123acd3a729901d1a71874700133107ec50",
    "b": "7f519eada7bda81bd826dba647910f8c4b9346ed8ccdc64e4b1abd11756dce1d2074aa263b88805ced70355a33b471ee",
    "n": "8cb91e82a3386d280f5d6f7e50e641df152f7109ed5456b31f166e6cac0425a7cf3ab6af6b7fc3103b883202e9046565",
    "h": 1,
    "Gx": "18de98b02db9a306f2afcd7235f72a819b80ab12ebd653172476fecd462aabffc4ff191b946a5f54d8d0aa2f418808cc",
    "Gy": "25ab056962d30651a114afd2755ad336747f93475b7a1fca3b88f2b6a208ccfe469408584dc2b2912675bf5b9e582928",
    "p": "8cb91e82a3386d280f5d6f7e50e641df152f7109ed5456b412b1da197fb71123acd3a729901d1a71874700133107ec53"
  },
  {
    "id": "brainpoolP512r1",
    "aliases": [],
    "oid": "1.3.36.3.3.2.8.1.1.13",
    "model": "weierstrass",
    "source": "rfc5639 §3.7",
    "a": "7830a3318b603b89e2327145ac234cc594cbdd8d3df91610a83441caea9863bc2ded5d5aa8253aa10a2ef1c98b9ac8b57f1117a72bf2c7b9e7c1ac4d77fc94ca",
    "b": "3df91610a83441caea9863bc2ded5d5aa8253aa10a2ef1c98b9ac8b57f1117a72bf2c7b9e7c1ac4d77fc94cadc083e67984050b75ebae5dd2809bd638016f723",
    "n": "aadd9db8dbe9c48b3fd4e6ae33c9fc07cb308db3b3c9d20ed6639cca70330870553e5c414ca92619418661197fac10471db1d381085ddaddb58796829ca90069",
    "h": 1,
    "Gx": "81aee4bdd82ed9645a21322e9c4c6a9385ed9f70b5d916c1b43b62eef4d0098eff3b1f78e2d0d48d50d1687b93b97d5f7c6d5047406a5e688b352209bcb9f822",
    "Gy": "7dde385d566332ecc0eabfa9cf7822fdf209f70024a57b1aa000c55b881f8111b2dcde494a5f485e5bca4bd88a2763aed1ca2b2fa8f0540678cd1e0f3ad80892",
    "p": "aadd9db8dbe9c48b3fd4e6ae33c9fc07cb308db3b3c9d20ed6639cca703308717d4d9b009bc66842aecda12ae6a380e62881ff2f2d82c68528aa6056583a48f3"
  },
  {
    "id": "brainpoolP512t1",
    "aliases": [],
    "oid": "1.3.36.3.3.2.8.1.1.14",
    "model": "weierstrass",
    "source": "rfc5639 §3.7",
    "a": "aadd9db8dbe9c48b3fd4e6ae33c9fc07cb308db3b3c9d20ed6639cca703308717d4d9b009bc66842aecda12ae6a380e62881ff2f2d82c68528aa6056583a48f0",
    "b": "7cbbbcf9441cfab76e1890e46884eae321f70c0bcb4981527897504bec3e36a62bcdfa2304976540f6450085f2dae145c22553b465763689180ea2571867423e",
    "n": "aadd9db8dbe9c48b3fd4e6ae33c9fc07cb308db3b3c9d20ed6639cca70330870553e5c414ca92619418661197fac10471db1d381085ddaddb58796829ca90069",
    "h": 1,
    "Gx": "640ece5c12788717b9c1ba06cbc2a6feba85842458c56dde9db1758d39c0313d82ba51735cdb3ea499aa77a7d6943a64f7a3f25fe26f06b51baa2696fa9035da",
    "Gy": "5b534bd595f5af0fa2c892376c84ace1bb4e3019b71634c01131159cae03cee9d9932184beef216bd71df2dadf86a627306ecff96dbb8bace198b61e00f8b332",
    "p": "aadd9db8dbe9c48b3fd4e6ae33c9fc07cb308db3b3c9d20ed6639cca703308717d4d9b009bc66842aecda12ae6a380e62881ff2f2d82c68528aa6056583a48f3"
  }
];
export const NAMED_CURVES = Object.freeze(records.map(record => Object.freeze({
  ...record, aliases: Object.freeze(record.aliases),
  ...Object.fromEntries(["p", "a", "b", "n", "Gx", "Gy", "polynomial"].filter(key => typeof record[key] === "string").map(key => [key, BigInt("0x" + record[key])])),
})));
