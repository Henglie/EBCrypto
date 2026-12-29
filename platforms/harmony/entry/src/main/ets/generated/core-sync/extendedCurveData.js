// Public named curve parameters: NIST SP 800-186 (including published updates),
// RFC 7748/8032/7836/9215, ANSSI FRP, NUMS and the original project definitions.
// Model coordinates and base points are separate from protocol wire formats.
const records = [
  {
    "id": "W-25519",
    "aliases": [],
    "oid": null,
    "model": "weierstrass",
    "source": "nist186 §3.2.1.6",
    "p": "7fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffed",
    "h": "8",
    "n": "1000000000000000000000000000000014def9dea2f79cd65812631a5cf5d3ed",
    "a": "2aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa984914a144",
    "b": "7b425ed097b425ed097b425ed097b425ed097b425ed097b4260b5e9c7710c864",
    "Gx": "2aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaad245a",
    "Gy": "5f51e65e475f794b1fe122d388b72eb36dc2b28192839e4dd6163a5d81312c14"
  },
  {
    "id": "W-448",
    "aliases": [],
    "oid": null,
    "model": "weierstrass",
    "source": "nist186 §3.2.1.7",
    "p": "fffffffffffffffffffffffffffffffffffffffffffffffffffffffeffffffffffffffffffffffffffffffffffffffffffffffffffffffff",
    "h": "4",
    "n": "3fffffffffffffffffffffffffffffffffffffffffffffffffffffff7cca23e9c44edb49aed63690216cc2728dc58f552378c292ab5844f3",
    "a": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa9fffffffffffffffffffffffffffffffffffffffffffffffe1a76d41f",
    "b": "5ed097b425ed097b425ed097b425ed097b425ed097b425ed097b425e71c71c71c71c71c71c71c71c71c71c71c71c71c71c72c87b7cc69f70",
    "Gx": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa0000000000000000000000000000000000000000000000000000cb91",
    "Gy": "7d235d1295f5b1f66c98ab6e58326fcecbae5d34f55545d060f75dc28df3f6edb8027e2346430d211312c4b150677af76fd7223d457b5b1a"
  },
  {
    "id": "Curve25519",
    "aliases": [],
    "oid": null,
    "model": "montgomery",
    "source": "nist186 / nist186-updates / rfc7748 §3.2.2.1",
    "p": "7fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffed",
    "h": "8",
    "n": "1000000000000000000000000000000014def9dea2f79cd65812631a5cf5d3ed",
    "A": "76d06",
    "B": "1",
    "Gx": "9",
    "Gy": "20ae19a1b8a086b4e01edd2c7748d14c923d4d7e6d7c61b229e9c5a27eced3d9"
  },
  {
    "id": "Curve448",
    "aliases": [],
    "oid": null,
    "model": "montgomery",
    "source": "nist186 §3.2.2.2",
    "p": "fffffffffffffffffffffffffffffffffffffffffffffffffffffffeffffffffffffffffffffffffffffffffffffffffffffffffffffffff",
    "h": "4",
    "n": "3fffffffffffffffffffffffffffffffffffffffffffffffffffffff7cca23e9c44edb49aed63690216cc2728dc58f552378c292ab5844f3",
    "A": "262a6",
    "B": "1",
    "Gx": "5",
    "Gy": "7d235d1295f5b1f66c98ab6e58326fcecbae5d34f55545d060f75dc28df3f6edb8027e2346430d211312c4b150677af76fd7223d457b5b1a"
  },
  {
    "id": "Edwards25519",
    "aliases": [
      "Ed25519 curve"
    ],
    "oid": null,
    "model": "edwards",
    "source": "nist186 §3.2.3.1",
    "p": "7fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffed",
    "h": "8",
    "n": "1000000000000000000000000000000014def9dea2f79cd65812631a5cf5d3ed",
    "a": "7fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffec",
    "d": "52036cee2b6ffe738cc740797779e89800700a4d4141d8ab75eb4dca135978a3",
    "Gx": "216936d3cd6e53fec0a4e231fdd6dc5c692cc7609525a7b2c9562d608f25d51a",
    "Gy": "6666666666666666666666666666666666666666666666666666666666666658"
  },
  {
    "id": "Edwards448",
    "aliases": [
      "Ed448 curve",
      "Ed448-Goldilocks"
    ],
    "oid": null,
    "model": "edwards",
    "source": "nist186 §3.2.3.2",
    "p": "fffffffffffffffffffffffffffffffffffffffffffffffffffffffeffffffffffffffffffffffffffffffffffffffffffffffffffffffff",
    "h": "4",
    "n": "3fffffffffffffffffffffffffffffffffffffffffffffffffffffff7cca23e9c44edb49aed63690216cc2728dc58f552378c292ab5844f3",
    "a": "1",
    "d": "fffffffffffffffffffffffffffffffffffffffffffffffffffffffeffffffffffffffffffffffffffffffffffffffffffffffffffff6756",
    "Gx": "4f1970c66bed0ded221d15a622bf36da9e146570470f1767ea6de324a3d3a46412ae1af72ab66511433b80e18b00938e2626a82bc70cc05e",
    "Gy": "693f46716eb6bc248876203756c9c7624bea73736ca3984087789c1e05a0c2d73ad3ff1ce67c39c4fdbd132c4ed7c8ad9808795bf230fa14"
  },
  {
    "id": "E448",
    "aliases": [],
    "oid": null,
    "model": "edwards",
    "source": "nist186 §3.2.3.3",
    "p": "fffffffffffffffffffffffffffffffffffffffffffffffffffffffeffffffffffffffffffffffffffffffffffffffffffffffffffffffff",
    "h": "4",
    "n": "3fffffffffffffffffffffffffffffffffffffffffffffffffffffff7cca23e9c44edb49aed63690216cc2728dc58f552378c292ab5844f3",
    "a": "1",
    "d": "d78b4bdc7f0daf19f24f38c29373a2ccad46157242a50f37809b1da3412a12e79ccc9c81264cfe9ad080997058fb61c4243cc32dbaa156b9",
    "Gx": "79a70b2b70400553ae7c9df416c792c61128751ac92969240c25a07d728bdc93e21f7787ed6972249de732f38496cd11698713093e9c04fc",
    "Gy": "7fffffffffffffffffffffffffffffffffffffffffffffffffffffff80000000000000000000000000000000000000000000000000000001"
  },
  {
    "id": "FRP256v1",
    "aliases": [],
    "oid": "1.2.250.1.223.101.256.1",
    "model": "weierstrass",
    "source": "frp-libecc §parameter arrays",
    "p": "f1fd178c0b3ad58f10126de8ce42435b3961adbcabc8ca6de8fcf353d86e9c03",
    "a": "f1fd178c0b3ad58f10126de8ce42435b3961adbcabc8ca6de8fcf353d86e9c00",
    "b": "ee353fca5428a9300d4aba754a44c00fdfec0c9ae4b1a1803075ed967b7bb73f",
    "Gx": "b6b3d4c356c139eb31183d4749d423958c27d2dcaf98b70164c97a2dd98f5cff",
    "Gy": "6142e0f7c8b204911f9271f0f3ecef8c2701c307e8e4c9e183115a1554062cfb",
    "n": "f1fd178c0b3ad58f10126de8ce42435b53dc67e140d2bf941ffdd459c6d655e1",
    "h": "1"
  },
  {
    "id": "gost_R3410_2001_CryptoPro_A_ParamSet",
    "aliases": [
      "gost_R3410_2001_CryptoPro_XchA_ParamSet",
      "gost_R3410_2012_256_paramSetB"
    ],
    "oid": "1.2.643.2.2.35.1",
    "aliasOids": [
      "1.2.643.2.2.36.0",
      "1.2.643.7.1.2.1.1.2"
    ],
    "model": "weierstrass",
    "source": "libecc-ec_params_gost_R3410_2001_CryptoPro_A_ParamSet.h / rfc9215 / rfc4357 / libecc-ec_params_gost_R3410_2001_CryptoPro_XchA_ParamSet.h / libecc-ec_params_gost_R3410_2012_256_paramSetB.h §parameter arrays and RFC9215 Appendix C",
    "p": "fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffd97",
    "a": "fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffd94",
    "b": "a6",
    "Gx": "1",
    "Gy": "8d91e471e0989cda27df505a453f2b7635294f2ddf23e3b122acc99c9e9f1e14",
    "n": "ffffffffffffffffffffffffffffffff6c611070995ad10045841b09b761b893",
    "h": "1"
  },
  {
    "id": "gost_R3410_2001_CryptoPro_B_ParamSet",
    "aliases": [
      "gost_R3410_2012_256_paramSetC"
    ],
    "oid": "1.2.643.2.2.35.2",
    "aliasOids": [
      "1.2.643.7.1.2.1.1.3"
    ],
    "model": "weierstrass",
    "source": "libecc-ec_params_gost_R3410_2001_CryptoPro_B_ParamSet.h / rfc9215 / rfc4357 / libecc-ec_params_gost_R3410_2012_256_paramSetC.h §parameter arrays and RFC9215 Appendix C",
    "p": "8000000000000000000000000000000000000000000000000000000000000c99",
    "a": "8000000000000000000000000000000000000000000000000000000000000c96",
    "b": "3e1af419a269a5f866a7d3c25c3df80ae979259373ff2b182f49d4ce7e1bbc8b",
    "Gx": "1",
    "Gy": "3fa8124359f96680b83d1c3eb2c070e5c545c9858d03ecfb744bf8d717717efc",
    "n": "800000000000000000000000000000015f700cfff1a624e5e497161bcc8a198f",
    "h": "1"
  },
  {
    "id": "gost_R3410_2001_CryptoPro_C_ParamSet",
    "aliases": [
      "gost_R3410_2001_CryptoPro_XchB_ParamSet",
      "gost_R3410_2012_256_paramSetD"
    ],
    "oid": "1.2.643.2.2.35.3",
    "aliasOids": [
      "1.2.643.2.2.36.1",
      "1.2.643.7.1.2.1.1.4"
    ],
    "model": "weierstrass",
    "source": "libecc-ec_params_gost_R3410_2001_CryptoPro_C_ParamSet.h / rfc9215 / rfc4357 / libecc-ec_params_gost_R3410_2001_CryptoPro_XchB_ParamSet.h / libecc-ec_params_gost_R3410_2012_256_paramSetD.h §parameter arrays and RFC9215 Appendix C",
    "p": "9b9f605f5a858107ab1ec85e6b41c8aacf846e86789051d37998f7b9022d759b",
    "a": "9b9f605f5a858107ab1ec85e6b41c8aacf846e86789051d37998f7b9022d7598",
    "b": "805a",
    "Gx": "0",
    "Gy": "41ece55743711a8c3cbf3783cd08c0ee4d4dc440d4641a8f366e550dfdb3bb67",
    "n": "9b9f605f5a858107ab1ec85e6b41c8aa582ca3511eddfb74f02f3a6598980bb9",
    "h": "1"
  },
  {
    "id": "gost_R3410_2001_TestParamSet",
    "aliases": [],
    "oid": "1.2.643.2.2.35.0",
    "model": "weierstrass",
    "source": "libecc-ec_params_gost_R3410_2001_TestParamSet.h / rfc9215 / rfc4357 §parameter arrays and RFC9215 Appendix C",
    "p": "8000000000000000000000000000000000000000000000000000000000000431",
    "a": "7",
    "b": "5fbff498aa938ce739b8e022fbafef40563f6e6a3472fc2a514c0ce9dae23b7e",
    "Gx": "2",
    "Gy": "8e2a8a0e65147d4bd6316030e16d19c85c97f0a9ca267122b96abbcea7e8fc8",
    "n": "8000000000000000000000000000000150fe8a1892976154c59cfc193accf5b3",
    "h": "1"
  },
  {
    "id": "gost_R3410_2012_256_paramSetA",
    "aliases": [],
    "oid": "1.2.643.7.1.2.1.1.1",
    "model": "weierstrass",
    "source": "libecc-ec_params_gost_R3410_2012_256_paramSetA.h / rfc9215 / rfc7836 §parameter arrays and RFC9215 Appendix C",
    "p": "fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffd97",
    "a": "c2173f1513981673af4892c23035a27ce25e2013bf95aa33b22c656f277e7335",
    "b": "295f9bae7428ed9ccc20e7c359a9d41a22fccd9108e17bf7ba9337a6f8ae9513",
    "Gx": "91e38443a5e82c0d880923425712b2bb658b9196932e02c78b2582fe742daa28",
    "Gy": "32879423ab1a0375895786c4bb46e9565fde0b5344766740af268adb32322e5c",
    "n": "400000000000000000000000000000000fd8cddfc87b6635c115af556c360c67",
    "h": "4"
  },
  {
    "id": "gost_R3410_2012_512_paramSetA",
    "aliases": [],
    "oid": "1.2.643.7.1.2.1.2.1",
    "model": "weierstrass",
    "source": "libecc-ec_params_gost_R3410_2012_512_paramSetA.h / rfc9215 / rfc7836 §parameter arrays and RFC9215 Appendix C",
    "p": "fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffdc7",
    "a": "fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffdc4",
    "b": "e8c2505dedfc86ddc1bd0b2b6667f1da34b82574761cb0e879bd081cfd0b6265ee3cb090f30d27614cb4574010da90dd862ef9d4ebee4761503190785a71c760",
    "Gx": "3",
    "Gy": "7503cfe87a836ae3a61b8816e25450e6ce5e1c93acf1abc1778064fdcbefa921df1626be4fd036e93d75e6a50e3a41e98028fe5fc235f5b889a589cb5215f2a4",
    "n": "ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff27e69532f48d89116ff22b8d4e0560609b4b38abfad2b85dcacdb1411f10b275",
    "h": "1"
  },
  {
    "id": "gost_R3410_2012_512_paramSetB",
    "aliases": [],
    "oid": "1.2.643.7.1.2.1.2.2",
    "model": "weierstrass",
    "source": "libecc-ec_params_gost_R3410_2012_512_paramSetB.h / rfc9215 / rfc7836 §parameter arrays and RFC9215 Appendix C",
    "p": "8000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000006f",
    "a": "8000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000006c",
    "b": "687d1b459dc841457e3e06cf6f5e2517b97c7d614af138bcbf85dc806c4b289f3e965d2db1416d217f8b276fad1ab69c50f78bee1fa3106efb8ccbc7c5140116",
    "Gx": "2",
    "Gy": "1a8f7eda389b094c2c071e3647a8940f3c123b697578c213be6dd9e6c8ec7335dcb228fd1edf4a39152cbcaaf8c0398828041055f94ceeec7e21340780fe41bd",
    "n": "800000000000000000000000000000000000000000000000000000000000000149a1ec142565a545acfdb77bd9d40cfa8b996712101bea0ec6346c54374f25bd",
    "h": "1"
  },
  {
    "id": "gost_R3410_2012_512_paramSetC",
    "aliases": [],
    "oid": "1.2.643.7.1.2.1.2.3",
    "model": "weierstrass",
    "source": "libecc-ec_params_gost_R3410_2012_512_paramSetC.h / rfc9215 / rfc7836 §parameter arrays and RFC9215 Appendix C",
    "p": "fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffdc7",
    "a": "dc9203e514a721875485a529d2c722fb187bc8980eb866644de41c68e143064546e861c0e2c9edd92ade71f46fcf50ff2ad97f951fda9f2a2eb6546f39689bd3",
    "b": "b4c4ee28cebc6c2c8ac12952cf37f16ac7efb6a9f69f4b57ffda2e4f0de5ade038cbc2fff719d2c18de0284b8bfef3b52b8cc7a5f5bf0a3c8d2319a5312557e1",
    "Gx": "e2e31edfc23de7bdebe241ce593ef5de2295b7a9cbaef021d385f7074cea043aa27272a7ae602bf2a7b9033db9ed3610c6fb85487eae97aac5bc7928c1950148",
    "Gy": "f5ce40d95b5eb899abbccff5911cb8577939804d6527378b8c108c3d2090ff9be18e2d33e3021ed2ef32d85822423b6304f726aa854bae07d0396e9a9addc40f",
    "n": "3fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffc98cdba46506ab004c33a9ff5147502cc8eda9e7a769a12694623cef47f023ed",
    "h": "4"
  },
  {
    "id": "gost_R3410_2012_512_paramSetTest",
    "aliases": [],
    "oid": "1.2.643.7.1.2.1.2.0",
    "model": "weierstrass",
    "source": "libecc-ec_params_gost_R3410_2012_512_paramSetTest.h / rfc9215 / rfc7836 §parameter arrays and RFC9215 Appendix C",
    "p": "4531acd1fe0023c7550d267b6b2fee80922b14b2ffb90f04d4eb7c09b5d2d15df1d852741af4704a0458047e80e4546d35b8336fac224dd81664bbf528be6373",
    "a": "7",
    "b": "1cff0806a31116da29d8cfa54e57eb748bc5f377e49400fdd788b649eca1ac4361834013b2ad7322480a89ca58e0cf74bc9e540c2add6897fad0a3084f302adc",
    "Gx": "24d19cc64572ee30f396bf6ebbfd7a6c5213b3b3d7057cc825f91093a68cd762fd60611262cd838dc6b60aa7eee804e28bc849977fac33b4b530f1b120248a9a",
    "Gy": "2bb312a43bd2ce6e0d020613c857acddcfbf061e91e5f2c3f32447c259f39b2c83ab156d77f1496bf7eb3351e1ee4e43dc1a18b91b24640b6dbb92cb1add371e",
    "n": "4531acd1fe0023c7550d267b6b2fee80922b14b2ffb90f04d4eb7c09b5d2d15da82f2d7ecb1dbac719905c5eecc423f1d86e25edbe23c595d644aaf187e6e6df",
    "h": "1"
  },
  {
    "id": "numsp256d1",
    "aliases": [],
    "oid": null,
    "model": "weierstrass",
    "source": "nums §§5",
    "p": "ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff43",
    "a": "ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff40",
    "b": "25581",
    "n": "ffffffffffffffffffffffffffffffffe43c8275ea265c6020ab20294751a825",
    "Gx": "1",
    "Gy": "696f1853c1e466d7fc82c96cceeedd6bd02c2f9375894ec10bf46306c2b56c77",
    "h": "1"
  },
  {
    "id": "numsp256t1",
    "aliases": [],
    "oid": null,
    "model": "edwards",
    "source": "nums §§5",
    "p": "ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff43",
    "a": "ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff42",
    "d": "3bee",
    "n": "3fffffffffffffffffffffffffffffffbe6aa55ad0a6bc64e5b84e6f1122b4ad",
    "Gx": "d",
    "Gy": "7d0ab41e2a1276dba3d330b39fa046bfbe2a6d63824d303f707f6fb5331cadba",
    "h": "4"
  },
  {
    "id": "numsp384d1",
    "aliases": [],
    "oid": null,
    "model": "weierstrass",
    "source": "nums §§5",
    "p": "fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffec3",
    "a": "fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffec0",
    "b": "ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff77bb",
    "n": "ffffffffffffffffffffffffffffffffffffffffffffffffd61eaf1eeb5d6881beda9d3d4c37e27a604d81f67b0e61b9",
    "Gx": "2",
    "Gy": "3c9f82cb4b87b4dc71e763e0663e5dbd8034ed422f04f82673330dc58d15ffa2b4a3d0bad5d30f865bcbbf503ea66f43",
    "h": "1"
  },
  {
    "id": "numsp384t1",
    "aliases": [],
    "oid": null,
    "model": "edwards",
    "source": "nums §§5",
    "p": "fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffec3",
    "a": "fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffec2",
    "d": "5158a",
    "n": "3fffffffffffffffffffffffffffffffffffffffffffffffecd7d11ed5a259a25a13a0458e39f4e451d6d71f70426e25",
    "Gx": "8",
    "Gy": "749cdaba136ce9b65bd4471794aa619daa5c7b4c930bff8ebd798a8ae753c6d72f003860febabad534a4acf5fa7f5bee",
    "h": "4"
  },
  {
    "id": "numsp512d1",
    "aliases": [],
    "oid": null,
    "model": "weierstrass",
    "source": "nums §§5",
    "p": "fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffdc7",
    "a": "fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffdc4",
    "b": "1d99b",
    "n": "ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff5b3ca4fb94e7831b4fc258ed97d0bdc63b568b36607cd243ce153f390433555d",
    "Gx": "2",
    "Gy": "1c282eb23327f9711952c250ea61ad53fcc13031cf6dd336e0b9328433afbdd8cc5a1c1f0c716fdc724dde537c2b0adb00bb3d08dc83755b205cc30d7f83cf28",
    "h": "1"
  },
  {
    "id": "numsp512t1",
    "aliases": [],
    "oid": null,
    "model": "edwards",
    "source": "nums §§5",
    "p": "fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffdc7",
    "a": "fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffdc6",
    "d": "9baa8",
    "n": "3fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffa7e50809efdabbb9a624784f449545f0dcea5ff0cb800f894e78d1cb0b5f0189",
    "Gx": "20",
    "Gy": "7d67e841dc4c467b605091d80869212f9ceb124bf726973f9ff048779e1d614e62ae2ece5057b5dad96b7a897c1d72799261134638750f4f0cb91027543b1c5e",
    "h": "4"
  },
  {
    "id": "BN254",
    "aliases": [
      "bn254",
      "alt_bn128",
      "Ethereum BN254"
    ],
    "oid": null,
    "model": "weierstrass",
    "source": "ark-bn254 / ark-bn254-fq / ark-bn254-fr §CurveConfig, curve coefficient and generator constants",
    "p": "30644e72e131a029b85045b68181585d97816a916871ca8d3c208c16d87cfd47",
    "n": "30644e72e131a029b85045b68181585d2833e84879b9709143e1f593f0000001",
    "a": "0",
    "b": "3",
    "Gx": "1",
    "Gy": "2",
    "h": "1"
  },
  {
    "id": "BLS12-377",
    "aliases": [
      "bls12_377"
    ],
    "oid": null,
    "model": "weierstrass",
    "source": "ark-bls12_377 / ark-bls12_377-fq / ark-bls12_377-fr §CurveConfig, curve coefficient and generator constants",
    "p": "1ae3a4617c510eac63b05c06ca1493b1a22d9f300f5138f1ef3622fba094800170b5d44300000008508c00000000001",
    "n": "12ab655e9a2ca55660b44d1e5c37b00159aa76fed00000010a11800000000001",
    "a": "0",
    "b": "1",
    "Gx": "8848defe740a67c8fc6225bf87ff5485951e2caa9d41bb188282c8bd37cb5cd5481512ffcd394eeab9b16eb21be9ef",
    "Gy": "1914a69c5102eff1f674f5d30afeec4bd7fb348ca3e52d96d182ad44fb82305c2fe3d3634a9591afd82de55559c8ea6",
    "h": "170b5d44300000000000000000000000"
  },
  {
    "id": "BLS12-381",
    "aliases": [
      "bls12_381"
    ],
    "oid": null,
    "model": "weierstrass",
    "source": "ark-bls12_381 / ark-bls12_381-fq / ark-bls12_381-fr §CurveConfig, curve coefficient and generator constants",
    "p": "1a0111ea397fe69a4b1ba7b6434bacd764774b84f38512bf6730d2a0f6b0f6241eabfffeb153ffffb9feffffffffaaab",
    "n": "73eda753299d7d483339d80809a1d80553bda402fffe5bfeffffffff00000001",
    "a": "0",
    "b": "4",
    "Gx": "17f1d3a73197d7942695638c4fa9ac0fc3688c4f9774b905a14e3a3f171bac586c55e83ff97a1aeffb3af00adb22c6bb",
    "Gy": "8b3f481e3aaa0f1a09e30ed741d8ae4fcf5e095d5d00af600db18cb2c04b3edd03cc744a2888ae40caa232946c5e7e1",
    "h": "396c8c005555e1568c00aaab0000aaab"
  },
  {
    "id": "BW6-761",
    "aliases": [
      "bw6_761"
    ],
    "oid": null,
    "model": "weierstrass",
    "source": "ark-bw6_761 / ark-bw6_761-fq / ark-bw6_761-fr §CurveConfig, curve coefficient and generator constants",
    "p": "122e824fb83ce0ad187c94004faff3eb926186a81d14688528275ef8087be41707ba638e584e91903cebaff25b423048689c8ed12f9fd9071dcd3dc73ebff2e98a116c25667a8f8160cf8aeeaf0a437e6913e6870000082f49d00000000008b",
    "n": "1ae3a4617c510eac63b05c06ca1493b1a22d9f300f5138f1ef3622fba094800170b5d44300000008508c00000000001",
    "a": "0",
    "b": "122e824fb83ce0ad187c94004faff3eb926186a81d14688528275ef8087be41707ba638e584e91903cebaff25b423048689c8ed12f9fd9071dcd3dc73ebff2e98a116c25667a8f8160cf8aeeaf0a437e6913e6870000082f49d00000000008a",
    "Gx": "1075b020ea190c8b277ce98a477beaee6a0cfb7551b27f0ee05c54b85f56fc779017ffac15520ac11dbfcd294c2e746a17a54ce47729b905bd71fa0c9ea097103758f9a280ca27f6750dd0356133e82055928aca6af603f4088f3af66e5b43d",
    "Gy": "58b84e0a6fc574e6fd637b45cc2a420f952589884c9ec61a7348d2a2e573a3265909f1af7e0dbac5b8fa1771b5b806cc685d31717a4c55be3fb90b6fc2cdd49f9df141b3053253b2b08119cad0fb93ad1cb2be0b20d2a1bafc8f2db4e95363",
    "h": "ad1972339049ce762c77d5ac34cb12efc856a0853c9db94cc61c554757551c0c832ba4061000003b3de580000000007c"
  },
  {
    "id": "BW6-767",
    "aliases": [
      "bw6_767"
    ],
    "oid": null,
    "model": "weierstrass",
    "source": "ark-bw6_767 / ark-bw6_767-fq / ark-bw6_767-fr §CurveConfig, curve coefficient and generator constants",
    "p": "51e2bcf25fa8992238259ea59a063294c36dc4098befce4230f8d18f41e3fc19665e4360b872007d3dd5a1b865cbe8dadc2ce0c034926d18fe0ef8c1c63df7d97cbc118805598e5c31732000974254c83a38b08e7179beb96896aaaec71538e7",
    "n": "1a0111ea397fe69a4b1ba7b6434bacd764774b84f38512bf6730d2a0f6b0f6241eabfffeb153ffffb9feffffffffaaab",
    "a": "0",
    "b": "1",
    "Gx": "150e067c2afccbac6f5a0dee58bc4a180a5de79876b516a091e03693e3ed8ffb6212c31cfd30b17d335a0a48ce788b3e61c53c6ea4fa67afcd6b4ef2e6613c3c32d2dfe4485da5e444f87b2886dbfdb651abfbaecbf011da75a2b2a99e774012",
    "Gy": "44865bfc43a69006e1f51b80b95b10da2f2964ed6c5e9d602ce88663261f5ab0b612bfdcd6f9e857c3e1613d51cd0ab532d0e963d40e4287457bec4bd8f0354ebc5c3e3fc57f6f3721403fe88f0aa57036913c481ac278e9d220c004d71f2e74",
    "h": "326212b5cf67cecaf7772b64205a0bc6758c9927410ca3a62c51e35fba8145036fae29bffb34d7c0d9fed0006fffaaabc"
  },
  {
    "id": "CP6-782",
    "aliases": [
      "cp6_782"
    ],
    "oid": null,
    "model": "weierstrass",
    "source": "ark-cp6_782 / ark-cp6_782-fq / ark-cp6_782-fr §CurveConfig, curve coefficient and generator constants",
    "p": "3848c4d2263babf8941fe959283d8f526663bc5d176b746af0266a7223ee72023d07830c728d80f9d78bab3596c8617c579252a3fb77c79c13201ad533049cfe6a399c2f764a12c4024bee135c065f4d26b7545d85c16dfd424adace79b57b942ae9",
    "n": "1ae3a4617c510eac63b05c06ca1493b1a22d9f300f5138f1ef3622fba094800170b5d44300000008508c00000000001",
    "a": "5",
    "b": "2cb242783886aa09fc09156f35a693ad0e1d487938eab7833f5561dbf155b5f686929058a68fc984aed1b629b6afdadce8d8b29a26000e3f51b31f3e383f77a1f36d8c34a82cdcf1b9fcb7e11a732e201cf2919605cd5f4c4aacaefe9e08c2e171de",
    "Gx": "dddd29680c771759a019b7406a68b0318156e7976ce0336b848a4fb86c6714af4777d361af3a2ea0ebe19416580e5b67c43dbd0cea8e77f47530dedade9abebef660f3927578e4efbe325b3f5edfbdf5e1c6b9bd5d34ee12b44290019736917c00e",
    "Gy": "13e8f5ea095b73a443f4883af4aad5dd1917c87f0324a13b407b7ae0c40f642e1cf1720355eb6bca331411a4224b5936abe8f448cd5f193566f88d0671603ff5c29cf55c37d2389d3e4c66365f0753358f1008a33075c0687a2dd2e1f08d97bf422b",
    "h": "217db47e14627ad0e19017f196cb845a3092abe3cbcbc14ec1501d05ea4214e35cd12784f9a65f3bd54eaf5657b9b57b942344"
  },
  {
    "id": "MNT4-298",
    "aliases": [
      "mnt4_298"
    ],
    "oid": null,
    "model": "weierstrass",
    "source": "ark-mnt4_298 / ark-mnt4_298-fq / ark-mnt4_298-fr §CurveConfig, curve coefficient and generator constants",
    "p": "3bcf7bcd473a266249da7b0548ecaeec9635d1330ea41a9e35e51200e12c90cd65a71660001",
    "n": "3bcf7bcd473a266249da7b0548ecaeec9635cf44194fb494c07925d6ad3bb4334a400000001",
    "a": "2",
    "b": "3545a27639415585ea4d523234fc3edd2a2070a085c7b980f4e9cd21a515d4b0ef528ec0fd5",
    "Gx": "7a2caf82a1ba85213fe6ca3875aee86aba8f73d69060c4079492b948dea216b5b9c8d2af46",
    "Gy": "2db619461cc82672f7f159fec2e89d0148dcc9862d36778c1afd96a71e29cba48e710a48ab2",
    "h": "1"
  },
  {
    "id": "MNT6-298",
    "aliases": [
      "mnt6_298"
    ],
    "oid": null,
    "model": "weierstrass",
    "source": "ark-mnt6_298 / ark-mnt6_298-fq / ark-mnt6_298-fr §CurveConfig, curve coefficient and generator constants",
    "p": "3bcf7bcd473a266249da7b0548ecaeec9635cf44194fb494c07925d6ad3bb4334a400000001",
    "n": "3bcf7bcd473a266249da7b0548ecaeec9635d1330ea41a9e35e51200e12c90cd65a71660001",
    "a": "b",
    "b": "d68c7b1dc5dd042e957b71c44d3d6c24e683fc09b420b1a2d263fde47ddba59463d0c65282",
    "Gx": "2a4feee24fd2c69d1d90471b2ba61ed56f9bad79b57e0b4c671392584bdadebc01abbc0447d",
    "Gy": "32986c245f6db2f82f4e037bf7afd69cbfcbff07fc25d71e9c75e1b97208a333d73d91d3028",
    "h": "1"
  },
  {
    "id": "MNT4-753",
    "aliases": [
      "mnt4_753"
    ],
    "oid": null,
    "model": "weierstrass",
    "source": "ark-mnt4_753 / ark-mnt4_753-fq / ark-mnt4_753-fr §CurveConfig, curve coefficient and generator constants",
    "p": "1c4c62d92c41110229022eee2cdadb7f997505b8fafed5eb7e8f96c97d87307fdb925e8a0ed8d99d124d9a15af79db117e776f218059db80f0da5cb537e38685acce9767254a4638810719ac425f0e39d54522cdd119f5e9063de245e8001",
    "n": "1c4c62d92c41110229022eee2cdadb7f997505b8fafed5eb7e8f96c97d87307fdb925e8a0ed8d99d124d9a15af79db26c5c28c859a99b3eebca9429212636b9dff97634993aa4d6c381bc3f0057974ea099170fa13a4fd90776e240000001",
    "a": "2",
    "b": "1373684a8c9dcae7a016ac5d7748d3313cd8e39051c596560835df0c9e50a5b59b882a92c78dc537e51a16703ec9855c77fc3d8bb21c8d68bb8cfb9db4b8c8fba773111c36c8b1b4e8f1ece940ef9eaad265458e06372009c9a0491678ef4",
    "Gx": "542f1dad450bb76a02d86daaffbaeb69995eb9efa5546444d40c82d6a271f1a438626d1ef781d1de4ffb1f806b314c5ad3463d98a4ea009d57aad9716f708885feff338dd73a5a7eeecfbce7cf95d3c2ab23be1c24740af0fdeb3b7f1981",
    "Gy": "4ab6473526e257b175ae94deb9e10aba4ba72f7fddcdea19cb10b2bf61f37ae2c456ee5599dd7c3dfa4100284833115aec5dea57ef53ee29157bdf1b741aebd423036db8fb990a342449caeb92fa6b031ea99cff05e05ec3be2e4a050358",
    "h": "1"
  },
  {
    "id": "MNT6-753",
    "aliases": [
      "mnt6_753"
    ],
    "oid": null,
    "model": "weierstrass",
    "source": "ark-mnt6_753 / ark-mnt6_753-fq / ark-mnt6_753-fr §CurveConfig, curve coefficient and generator constants",
    "p": "1c4c62d92c41110229022eee2cdadb7f997505b8fafed5eb7e8f96c97d87307fdb925e8a0ed8d99d124d9a15af79db26c5c28c859a99b3eebca9429212636b9dff97634993aa4d6c381bc3f0057974ea099170fa13a4fd90776e240000001",
    "n": "1c4c62d92c41110229022eee2cdadb7f997505b8fafed5eb7e8f96c97d87307fdb925e8a0ed8d99d124d9a15af79db117e776f218059db80f0da5cb537e38685acce9767254a4638810719ac425f0e39d54522cdd119f5e9063de245e8001",
    "a": "b",
    "b": "7da285e70863c79d56446237ce2e1468d14ae9bb64b2bb01b10e60a5d5dfe0a25714b7985993f62f03b22a9a3c737a1a1e0fcf2c43d7bf847957c34cca1e3585f9a80a95f401867c4e80f4747fde5aba7505ba6fcf2485540b13dfc8468a",
    "Gx": "255f8e876e831147412cfb1002284f30338088131c2437e884c4997fd1dcb409367d0c0d5fc5e818771b931f1d5bdd069ce5e3c57b6df120cee3cd9d867e66d11acbf7da60895b8b3d9d442c4c4123329a6fefa9a1f3f7a1fbd93a7bffb8",
    "Gy": "128c02fff6e2eb3fca70dc1063bac34551801202a3585bdd6d7722c6c07d7873bb02d4c7a18ed9c4bd3c7ed0ffb31c57e610dc7a593cce5a792e94d0020c335b74d9992f5cbf4b2cc4c42eff9a5a6c4521df9855687139f0c51754c0ccc49",
    "h": "1"
  },
  {
    "id": "Pallas",
    "aliases": [
      "pallas"
    ],
    "oid": null,
    "model": "weierstrass",
    "source": "ark-pallas / ark-pallas-fq / ark-pallas-fr §CurveConfig, curve coefficient and generator constants",
    "p": "40000000000000000000000000000000224698fc094cf91b992d30ed00000001",
    "n": "40000000000000000000000000000000224698fc0994a8dd8c46eb2100000001",
    "a": "0",
    "b": "5",
    "Gx": "40000000000000000000000000000000224698fc094cf91b992d30ed00000000",
    "Gy": "2",
    "h": "1"
  },
  {
    "id": "Vesta",
    "aliases": [
      "vesta"
    ],
    "oid": null,
    "model": "weierstrass",
    "source": "ark-vesta / ark-vesta-fq / ark-vesta-fr §CurveConfig, curve coefficient and generator constants",
    "p": "40000000000000000000000000000000224698fc0994a8dd8c46eb2100000001",
    "n": "40000000000000000000000000000000224698fc094cf91b992d30ed00000001",
    "a": "0",
    "b": "5",
    "Gx": "40000000000000000000000000000000224698fc0994a8dd8c46eb2100000000",
    "Gy": "2",
    "h": "1"
  },
  {
    "id": "grumpkin",
    "aliases": [],
    "oid": null,
    "model": "weierstrass",
    "source": "ark-grumpkin / ark-grumpkin-fq / ark-grumpkin-fr §CurveConfig, curve coefficient and generator constants",
    "p": "30644e72e131a029b85045b68181585d2833e84879b9709143e1f593f0000001",
    "n": "30644e72e131a029b85045b68181585d97816a916871ca8d3c208c16d87cfd47",
    "a": "0",
    "b": "30644e72e131a029b85045b68181585d2833e84879b9709143e1f593effffff0",
    "Gx": "1",
    "Gy": "2cf135e7506a45d632d270d45f1181294833fc48d823f272c",
    "h": "1"
  },
  {
    "id": "Jubjub",
    "aliases": [
      "ed_on_bls12_381"
    ],
    "oid": null,
    "model": "edwards",
    "source": "ark-ed_on_bls12_381 / ark-ed_on_bls12_381-fq / ark-ed_on_bls12_381-fr §CurveConfig, curve coefficient and generator constants",
    "p": "73eda753299d7d483339d80809a1d80553bda402fffe5bfeffffffff00000001",
    "n": "e7db4ea6533afa906673b0101343b00a6682093ccc81082d0970e5ed6f72cb7",
    "a": "73eda753299d7d483339d80809a1d80553bda402fffe5bfeffffffff00000000",
    "d": "2a9318e74bfa2b48f5fd9207e6bd7fd4292d7f6d37579d2601065fd6d6343eb1",
    "Gx": "11dafe5d23e1218086a365b99fbf3d3be72f6afd7d1f72623e6b071492d1122b",
    "Gy": "1d523cf1ddab1a1793132e78c866c0c33e26ba5cc220fed7cc3f870e59d292aa",
    "h": "8"
  },
  {
    "id": "Bandersnatch",
    "aliases": [
      "ed_on_bls12_381_bandersnatch"
    ],
    "oid": null,
    "model": "edwards",
    "source": "ark-ed_on_bls12_381_bandersnatch / ark-ed_on_bls12_381_bandersnatch-fq / ark-ed_on_bls12_381_bandersnatch-fr §CurveConfig, curve coefficient and generator constants",
    "p": "73eda753299d7d483339d80809a1d80553bda402fffe5bfeffffffff00000001",
    "n": "1cfb69d4ca675f520cce760202687600ff8f87007419047174fd06b52876e7e1",
    "a": "73eda753299d7d483339d80809a1d80553bda402fffe5bfefffffffefffffffc",
    "d": "6389c12633c267cbc66e3bf86be3b6d8cb66677177e54f92b369f2f5188d58e7",
    "Gx": "29c132cc2c0b34c5743711777bbe42f32b79c022ad998465e1e71866a252ae18",
    "Gy": "2a6c669eda123e0f157d8b50badcd586358cad81eee464605e3167b6cc974166",
    "h": "4"
  },
  {
    "id": "ed_on_bls12_377",
    "aliases": [],
    "oid": null,
    "model": "edwards",
    "source": "ark-ed_on_bls12_377 / ark-ed_on_bls12_377-fq / ark-ed_on_bls12_377-fr §CurveConfig, curve coefficient and generator constants",
    "p": "12ab655e9a2ca55660b44d1e5c37b00159aa76fed00000010a11800000000001",
    "n": "4aad957a68b2955982d1347970dec005293a3afc43c8afeb95aee9ac33fd9ff",
    "a": "12ab655e9a2ca55660b44d1e5c37b00159aa76fed00000010a11800000000000",
    "d": "bcd",
    "Gx": "9f1b5a5baf6acf06fed91c9ae9ebfa06068dd2835790980894e2328f3ebca05",
    "Gy": "9a20df36571ac3cd906b256080ba8454453c177aaf3131bb50a67bf1a806781",
    "h": "4"
  },
  {
    "id": "BabyJubjub-normalized",
    "aliases": [
      "ed_on_bn254"
    ],
    "oid": null,
    "model": "edwards",
    "source": "ark-ed_on_bn254 / ark-ed_on_bn254-fq / ark-ed_on_bn254-fr §CurveConfig, curve coefficient and generator constants",
    "p": "30644e72e131a029b85045b68181585d2833e84879b9709143e1f593f0000001",
    "n": "60c89ce5c263405370a08b6d0302b0bab3eedb83920ee0a677297dc392126f1",
    "a": "1",
    "d": "1575bd81821016c07a5fd2dee78446612498beee8e01a829736c2b06fb281473",
    "Gx": "2b8cfd91b905cae31d41e7dedf4a927ee3bc429aad7e344d59d2810d82876c32",
    "Gy": "2aaa6c24a758209e90aced1f10277b762a7c1115dbc0e16ac276fc2c671a861f",
    "h": "8"
  },
  {
    "id": "ed_on_cp6_782",
    "aliases": [
      "ed_on_bw6_761"
    ],
    "oid": null,
    "model": "edwards",
    "source": "ark-ed_on_cp6_782 / ark-ed_on_cp6_782-fq / ark-ed_on_cp6_782-fr §CurveConfig, curve coefficient and generator constants",
    "p": "1ae3a4617c510eac63b05c06ca1493b1a22d9f300f5138f1ef3622fba094800170b5d44300000008508c00000000001",
    "n": "35c748c2f8a21d58c760b80d94292763445b3e601ea271e1d75fe7d6eeb84234066d10f5d893814103486497d95295",
    "a": "1ae3a4617c510eac63b05c06ca1493b1a22d9f300f5138f1ef3622fba094800170b5d44300000008508c00000000000",
    "d": "1377f",
    "Gx": "12293502447b5d0c30a7d5b70356e1d4c41c6eb2abc7f0b02e1fbaf0af314315da88626965b066baab61e6fdfe4fc77",
    "Gy": "15ac503330ebb653c390c77f2c0d168e1eaa5231e3e4c0edfd7952682e87102f83f929f663db5fc41212982c2ec79d1",
    "h": "8"
  },
  {
    "id": "ed_on_mnt4_298",
    "aliases": [],
    "oid": null,
    "model": "edwards",
    "source": "ark-ed_on_mnt4_298 / ark-ed_on_mnt4_298-fq / ark-ed_on_mnt4_298-fr §CurveConfig, curve coefficient and generator constants",
    "p": "3bcf7bcd473a266249da7b0548ecaeec9635cf44194fb494c07925d6ad3bb4334a400000001",
    "n": "ef3def351ce899892769ec1523b2bbb258d741d4add01140082ba31b38d7996c77e1466fd7",
    "a": "3bcf7bcd473a266249da7b0548ecaeec9635cf44194fb494c07925d6ad3bb4334a400000000",
    "d": "1074",
    "Gx": "237da897a243cd7ee91f1d2c73b7052f8f94692d561bb0abd874b4845646440493fcc783383",
    "Gy": "38e355570501b81d74990e63c8473ae09cc2e3819e632cf1a62e36d1d86674d16680e688a2f",
    "h": "4"
  },
  {
    "id": "ed_on_mnt4_753",
    "aliases": [],
    "oid": null,
    "model": "edwards",
    "source": "ark-ed_on_mnt4_753 / ark-ed_on_mnt4_753-fq / ark-ed_on_mnt4_753-fr §CurveConfig, curve coefficient and generator constants",
    "p": "1c4c62d92c41110229022eee2cdadb7f997505b8fafed5eb7e8f96c97d87307fdb925e8a0ed8d99d124d9a15af79db26c5c28c859a99b3eebca9429212636b9dff97634993aa4d6c381bc3f0057974ea099170fa13a4fd90776e240000001",
    "n": "3898c5b25882220452045ddc59b5b6ff32ea0b71f5fdabd6fd1f2d92fb0e60ffb724bd141db1b33a249b342b5ef3b6490a08dc5d9e56d02724ae1c7684ca32bc5b518d7f9ce55d422dc9afaf4cc80d5ef4ec9727f1071a9ea9f328f16381",
    "a": "1c4c62d92c41110229022eee2cdadb7f997505b8fafed5eb7e8f96c97d87307fdb925e8a0ed8d99d124d9a15af79db26c5c28c859a99b3eebca9429212636b9dff97634993aa4d6c381bc3f0057974ea099170fa13a4fd90776e240000000",
    "d": "4d8fa",
    "Gx": "1bc6d7f99852996745290f765035b4b176da7cb9528231d26a762f1f04b81c5c09dd0d459ed9e6f6e19c51dce08727f4051a5fe8e3a81e9170d526acc889332ff3f05b68cfe7e034fb90627c94c9f0210e109f4d23c3b302bce19e4a6626a",
    "Gy": "c536a7d5a6861f8634df62cb95334d0f9d1c9ffd03c068d29d98879ba75b7c9fd0a574741492844f448b75d0118b2d2c57f265e4ec7a81e1dc79d6138ac5b72651407485ea362fa0f9669d4845ffa94b2a72a988b70d3a6541ba3a4b1f09",
    "h": "8"
  },
  {
    "id": "BabyJubjub",
    "aliases": [
      "Baby-Jubjub"
    ],
    "oid": null,
    "model": "edwards",
    "source": "babyjubjub / erc2494 / babyjubjub-spec-page §Generator versus Base8",
    "p": "30644e72e131a029b85045b68181585d2833e84879b9709143e1f593f0000001",
    "a": "292fc",
    "d": "292f8",
    "n": "60c89ce5c263405370a08b6d0302b0bab3eedb83920ee0a677297dc392126f1",
    "h": "8",
    "Gx": "bb77a6ad63e739b4eacb2e09d6277c12ab8d8010534e0b62893f3f6bb957051",
    "Gy": "25797203f7a0b24925572e1cd16bf9edfce0051fb9e133774b3c257a872d7d8b"
  },
  {
    "id": "StarkCurve",
    "aliases": [
      "Stark curve",
      "stark-curve"
    ],
    "oid": null,
    "model": "weierstrass",
    "source": "stark-pedersen-params / stark-parameters §EC_GEN = CONSTANT_POINTS[1]",
    "p": "800000000000011000000000000000000000000000000000000000000000001",
    "a": "1",
    "b": "6f21413efbe40de150e596d72f7a8c5609ad26c15c915c1f4cdfcb99cee9e89",
    "n": "800000000000010ffffffffffffffffb781126dcae7b2321e66a241adc64d2f",
    "h": "1",
    "Gx": "1ef15c18599971b7beced415a40f0c7deacfd9b0d1819e03d723d8bc943cfca",
    "Gy": "5668060aa49730b7be4801df46ec62de53ecd11abe43a32873000c36e8dc1f"
  },
  {
    "id": "SM9-BN256",
    "aliases": [
      "SM9 BN curve"
    ],
    "oid": null,
    "model": "weierstrass",
    "source": "gmsm-sm9-constants / gmsm-sm9-curve §OrderBytes, p, curveGen",
    "p": "b640000002a3a6f1d603ab4ff58ec74521f2934b1a7aeedbe56f9b27e351457d",
    "n": "b640000002a3a6f1d603ab4ff58ec74449f2934b18ea8beee56ee19cd69ecf25",
    "a": "0",
    "b": "5",
    "Gx": "93de051d62bf718ff5ed0704487d01d6e1e4086909dc3280e8c4e4817c66dddd",
    "Gy": "21fe8dda4f21e607631065125c395bbc1c1c00cbfa6024350c464cd70a3ea616",
    "h": "1"
  },
  {
    "id": "secq256k1",
    "aliases": [],
    "oid": null,
    "model": "weierstrass",
    "source": "Arkworks algebra secq256k1 (722284bc16aa), https://github.com/arkworks-rs/algebra/blob/722284bc16aaf3eae2c49a28840477745b37ac46/curves/secq256k1/src/curves/mod.rs; reciprocal fields of secp256k1, not a SEC 2 standardized curve",
    "p": "fffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141",
    "a": "0",
    "b": "7",
    "n": "fffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2f",
    "h": "1",
    "Gx": "76c39f5585cb160eb6b06c87a2ce32e23134e45a097781a6a24288e37702eda6",
    "Gy": "3ffc646c7b2918b5dc2d265a8e82a7f7d18983d26e8dc055a4120ddad952677f"
  }
];
export const EXTENDED_CURVES = Object.freeze(records.map(record => Object.freeze({
 ...record, aliases: Object.freeze(record.aliases),
 ...Object.fromEntries(["p", "a", "b", "d", "A", "B", "n", "h", "Gx", "Gy"].filter(key => typeof record[key] === "string").map(key => [key, BigInt("0x" + record[key])])),
})));
