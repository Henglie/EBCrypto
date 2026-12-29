/*
 * CRC Checksum 全预设校验、批量校验与单/双字节损坏定位纠错实现。
 *
 * 包含 2 个 op（不影响既有 crcGeneric / crc32 / crc16）：
 *   crcChecksum          —— 内置 171 个标准命名 CRC 预设 + Custom，输出小写 hex；可选单/双字节损坏定位纠错
 *   generateAllChecksums —— 按标准位宽顺序输出 171 个 CRC + Fletcher-8/16/32/64 + Adler-32
 *
 * CRC 参数依据 Greg Cook《Catalogue of parametrised CRC algorithms》（CRC RevEng 标准目录）；
 * 宽度 3–82 位全部用 BigInt 精确实现，>=8 位走 256 项查表，<8 位逐位计算。
 */
import { register } from "./registry.js";

const CRC_TABLE = {
  "CRC-3/GSM": [3, 0x3n, 0x0n, false, false, 0x7n],
  "CRC-3/ROHC": [3, 0x3n, 0x7n, true, true, 0x0n],
  "CRC-4/G-704": [4, 0x3n, 0x0n, true, true, 0x0n],
  "CRC-4/INTERLAKEN": [4, 0x3n, 0xFn, false, false, 0xFn],
  "CRC-4/ITU": [4, 0x3n, 0x0n, true, true, 0x0n],
  "CRC-5/EPC": [5, 0x09n, 0x09n, false, false, 0x00n],
  "CRC-5/EPC-C1G2": [5, 0x09n, 0x09n, false, false, 0x00n],
  "CRC-5/G-704": [5, 0x15n, 0x00n, true, true, 0x00n],
  "CRC-5/ITU": [5, 0x15n, 0x00n, true, true, 0x00n],
  "CRC-5/USB": [5, 0x05n, 0x1Fn, true, true, 0x1Fn],
  "CRC-6/CDMA2000-A": [6, 0x27n, 0x3Fn, false, false, 0x00n],
  "CRC-6/CDMA2000-B": [6, 0x07n, 0x3Fn, false, false, 0x00n],
  "CRC-6/DARC": [6, 0x19n, 0x00n, true, true, 0x00n],
  "CRC-6/G-704": [6, 0x03n, 0x00n, true, true, 0x00n],
  "CRC-6/GSM": [6, 0x2Fn, 0x00n, false, false, 0x3Fn],
  "CRC-6/ITU": [6, 0x03n, 0x00n, true, true, 0x00n],
  "CRC-7/MMC": [7, 0x09n, 0x00n, false, false, 0x00n],
  "CRC-7/ROHC": [7, 0x4Fn, 0x7Fn, true, true, 0x00n],
  "CRC-7/UMTS": [7, 0x45n, 0x00n, false, false, 0x00n],
  "CRC-8": [8, 0x07n, 0x00n, false, false, 0x00n],
  "CRC-8/8H2F": [8, 0x2Fn, 0xFFn, false, false, 0xFFn],
  "CRC-8/AES": [8, 0x1Dn, 0xFFn, true, true, 0x00n],
  "CRC-8/AUTOSAR": [8, 0x2Fn, 0xFFn, false, false, 0xFFn],
  "CRC-8/BLUETOOTH": [8, 0xA7n, 0x00n, true, true, 0x00n],
  "CRC-8/CDMA2000": [8, 0x9Bn, 0xFFn, false, false, 0x00n],
  "CRC-8/DARC": [8, 0x39n, 0x00n, true, true, 0x00n],
  "CRC-8/DVB-S2": [8, 0xD5n, 0x00n, false, false, 0x00n],
  "CRC-8/EBU": [8, 0x1Dn, 0xFFn, true, true, 0x00n],
  "CRC-8/GSM-A": [8, 0x1Dn, 0x00n, false, false, 0x00n],
  "CRC-8/GSM-B": [8, 0x49n, 0x00n, false, false, 0xFFn],
  "CRC-8/HITAG": [8, 0x1Dn, 0xFFn, false, false, 0x00n],
  "CRC-8/I-432-1": [8, 0x07n, 0x00n, false, false, 0x55n],
  "CRC-8/I-CODE": [8, 0x1Dn, 0xFDn, false, false, 0x00n],
  "CRC-8/ITU": [8, 0x07n, 0x00n, false, false, 0x55n],
  "CRC-8/LTE": [8, 0x9Bn, 0x00n, false, false, 0x00n],
  "CRC-8/MAXIM": [8, 0x31n, 0x00n, true, true, 0x00n],
  "CRC-8/MAXIM-DOW": [8, 0x31n, 0x00n, true, true, 0x00n],
  "CRC-8/MIFARE-MAD": [8, 0x1Dn, 0xC7n, false, false, 0x00n],
  "CRC-8/NRSC-5": [8, 0x31n, 0xFFn, false, false, 0x00n],
  "CRC-8/OPENSAFETY": [8, 0x2Fn, 0x00n, false, false, 0x00n],
  "CRC-8/ROHC": [8, 0x07n, 0xFFn, true, true, 0x00n],
  "CRC-8/SAE-J1850": [8, 0x1Dn, 0xFFn, false, false, 0xFFn],
  "CRC-8/SAE-J1850-ZERO": [8, 0x1Dn, 0x00n, false, false, 0x00n],
  "CRC-8/SMBUS": [8, 0x07n, 0x00n, false, false, 0x00n],
  "CRC-8/TECH-3250": [8, 0x1Dn, 0xFFn, true, true, 0x00n],
  "CRC-8/WCDMA": [8, 0x9Bn, 0x00n, true, true, 0x00n],
  "CRC-10/ATM": [10, 0x233n, 0x000n, false, false, 0x000n],
  "CRC-10/CDMA2000": [10, 0x3D9n, 0x3FFn, false, false, 0x000n],
  "CRC-10/GSM": [10, 0x175n, 0x000n, false, false, 0x3FFn],
  "CRC-10/I-610": [10, 0x233n, 0x000n, false, false, 0x000n],
  "CRC-11/FLEXRAY": [11, 0x385n, 0x01An, false, false, 0x000n],
  "CRC-11/UMTS": [11, 0x307n, 0x000n, false, false, 0x000n],
  "CRC-12/3GPP": [12, 0x80Fn, 0x000n, false, true, 0x000n],
  "CRC-12/CDMA2000": [12, 0xF13n, 0xFFFn, false, false, 0x000n],
  "CRC-12/DECT": [12, 0x80Fn, 0x000n, false, false, 0x000n],
  "CRC-12/GSM": [12, 0xD31n, 0x000n, false, false, 0xFFFn],
  "CRC-12/UMTS": [12, 0x80Fn, 0x000n, false, true, 0x000n],
  "CRC-13/BBC": [13, 0x1CF5n, 0x0000n, false, false, 0x0000n],
  "CRC-14/DARC": [14, 0x0805n, 0x0000n, true, true, 0x0000n],
  "CRC-14/GSM": [14, 0x202Dn, 0x0000n, false, false, 0x3FFFn],
  "CRC-15/CAN": [15, 0x4599n, 0x0000n, false, false, 0x0000n],
  "CRC-15/MPT1327": [15, 0x6815n, 0x0000n, false, false, 0x0001n],
  "CRC-16": [16, 0x8005n, 0x0000n, true, true, 0x0000n],
  "CRC-16/A": [16, 0x1021n, 0xC6C6n, true, true, 0x0000n],
  "CRC-16/ACORN": [16, 0x1021n, 0x0000n, false, false, 0x0000n],
  "CRC-16/ARC": [16, 0x8005n, 0x0000n, true, true, 0x0000n],
  "CRC-16/AUG-CCITT": [16, 0x1021n, 0x1D0Fn, false, false, 0x0000n],
  "CRC-16/AUTOSAR": [16, 0x1021n, 0xFFFFn, false, false, 0x0000n],
  "CRC-16/B": [16, 0x1021n, 0xFFFFn, true, true, 0xFFFFn],
  "CRC-16/BLUETOOTH": [16, 0x1021n, 0x0000n, true, true, 0x0000n],
  "CRC-16/BUYPASS": [16, 0x8005n, 0x0000n, false, false, 0x0000n],
  "CRC-16/CCITT": [16, 0x1021n, 0x0000n, true, true, 0x0000n],
  "CRC-16/CCITT-FALSE": [16, 0x1021n, 0xFFFFn, false, false, 0x0000n],
  "CRC-16/CCITT-TRUE": [16, 0x1021n, 0x0000n, true, true, 0x0000n],
  "CRC-16/CCITT-ZERO": [16, 0x1021n, 0x0000n, false, false, 0x0000n],
  "CRC-16/CDMA2000": [16, 0xC867n, 0xFFFFn, false, false, 0x0000n],
  "CRC-16/CMS": [16, 0x8005n, 0xFFFFn, false, false, 0x0000n],
  "CRC-16/DARC": [16, 0x1021n, 0xFFFFn, false, false, 0xFFFFn],
  "CRC-16/DDS-110": [16, 0x8005n, 0x800Dn, false, false, 0x0000n],
  "CRC-16/DECT-R": [16, 0x0589n, 0x0000n, false, false, 0x0001n],
  "CRC-16/DECT-X": [16, 0x0589n, 0x0000n, false, false, 0x0000n],
  "CRC-16/DNP": [16, 0x3D65n, 0x0000n, true, true, 0xFFFFn],
  "CRC-16/EN-13757": [16, 0x3D65n, 0x0000n, false, false, 0xFFFFn],
  "CRC-16/EPC": [16, 0x1021n, 0xFFFFn, false, false, 0xFFFFn],
  "CRC-16/EPC-C1G2": [16, 0x1021n, 0xFFFFn, false, false, 0xFFFFn],
  "CRC-16/GENIBUS": [16, 0x1021n, 0xFFFFn, false, false, 0xFFFFn],
  "CRC-16/GSM": [16, 0x1021n, 0x0000n, false, false, 0xFFFFn],
  "CRC-16/I-CODE": [16, 0x1021n, 0xFFFFn, false, false, 0xFFFFn],
  "CRC-16/IBM": [16, 0x8005n, 0x0000n, true, true, 0x0000n],
  "CRC-16/IBM-3740": [16, 0x1021n, 0xFFFFn, false, false, 0x0000n],
  "CRC-16/IBM-SDLC": [16, 0x1021n, 0xFFFFn, true, true, 0xFFFFn],
  "CRC-16/IEC-61158-2": [16, 0x1DCFn, 0xFFFFn, false, false, 0xFFFFn],
  "CRC-16/ISO-HDLC": [16, 0x1021n, 0xFFFFn, true, true, 0xFFFFn],
  "CRC-16/ISO-IEC-14443-3-A": [16, 0x1021n, 0xC6C6n, true, true, 0x0000n],
  "CRC-16/ISO-IEC-14443-3-B": [16, 0x1021n, 0xFFFFn, true, true, 0xFFFFn],
  "CRC-16/KERMIT": [16, 0x1021n, 0x0000n, true, true, 0x0000n],
  "CRC-16/LHA": [16, 0x8005n, 0x0000n, true, true, 0x0000n],
  "CRC-16/LJ1200": [16, 0x6F63n, 0x0000n, false, false, 0x0000n],
  "CRC-16/LTE": [16, 0x1021n, 0x0000n, false, false, 0x0000n],
  "CRC-16/M17": [16, 0x5935n, 0xFFFFn, false, false, 0x0000n],
  "CRC-16/MAXIM": [16, 0x8005n, 0x0000n, true, true, 0xFFFFn],
  "CRC-16/MAXIM-DOW": [16, 0x8005n, 0x0000n, true, true, 0xFFFFn],
  "CRC-16/MCRF4XX": [16, 0x1021n, 0xFFFFn, true, true, 0x0000n],
  "CRC-16/MODBUS": [16, 0x8005n, 0xFFFFn, true, true, 0x0000n],
  "CRC-16/NRSC-5": [16, 0x080Bn, 0xFFFFn, true, true, 0x0000n],
  "CRC-16/OPENSAFETY-A": [16, 0x5935n, 0x0000n, false, false, 0x0000n],
  "CRC-16/OPENSAFETY-B": [16, 0x755Bn, 0x0000n, false, false, 0x0000n],
  "CRC-16/PROFIBUS": [16, 0x1DCFn, 0xFFFFn, false, false, 0xFFFFn],
  "CRC-16/RIELLO": [16, 0x1021n, 0xB2AAn, true, true, 0x0000n],
  "CRC-16/SPI-FUJITSU": [16, 0x1021n, 0x1D0Fn, false, false, 0x0000n],
  "CRC-16/T10-DIF": [16, 0x8BB7n, 0x0000n, false, false, 0x0000n],
  "CRC-16/TELEDISK": [16, 0xA097n, 0x0000n, false, false, 0x0000n],
  "CRC-16/TMS37157": [16, 0x1021n, 0x89ECn, true, true, 0x0000n],
  "CRC-16/UMTS": [16, 0x8005n, 0x0000n, false, false, 0x0000n],
  "CRC-16/USB": [16, 0x8005n, 0xFFFFn, true, true, 0xFFFFn],
  "CRC-16/V-41-LSB": [16, 0x1021n, 0x0000n, true, true, 0x0000n],
  "CRC-16/V-41-MSB": [16, 0x1021n, 0x0000n, false, false, 0x0000n],
  "CRC-16/VERIFONE": [16, 0x8005n, 0x0000n, false, false, 0x0000n],
  "CRC-16/X-25": [16, 0x1021n, 0xFFFFn, true, true, 0xFFFFn],
  "CRC-16/XMODEM": [16, 0x1021n, 0x0000n, false, false, 0x0000n],
  "CRC-16/ZMODEM": [16, 0x1021n, 0x0000n, false, false, 0x0000n],
  "CRC-17/CAN-FD": [17, 0x1685Bn, 0x00000n, false, false, 0x00000n],
  "CRC-21/CAN-FD": [21, 0x102899n, 0x000000n, false, false, 0x000000n],
  "CRC-24/BLE": [24, 0x00065Bn, 0x555555n, true, true, 0x000000n],
  "CRC-24/FLEXRAY-A": [24, 0x5D6DCBn, 0xFEDCBAn, false, false, 0x000000n],
  "CRC-24/FLEXRAY-B": [24, 0x5D6DCBn, 0xABCDEFn, false, false, 0x000000n],
  "CRC-24/INTERLAKEN": [24, 0x328B63n, 0xFFFFFFn, false, false, 0xFFFFFFn],
  "CRC-24/LTE-A": [24, 0x864CFBn, 0x000000n, false, false, 0x000000n],
  "CRC-24/LTE-B": [24, 0x800063n, 0x000000n, false, false, 0x000000n],
  "CRC-24/OPENPGP": [24, 0x864CFBn, 0xB704CEn, false, false, 0x000000n],
  "CRC-24/OS-9": [24, 0x800063n, 0xFFFFFFn, false, false, 0xFFFFFFn],
  "CRC-30/CDMA": [30, 0x2030B9C7n, 0x3FFFFFFFn, false, false, 0x3FFFFFFFn],
  "CRC-31/PHILIPS": [31, 0x04C11DB7n, 0x7FFFFFFFn, false, false, 0x7FFFFFFFn],
  "CRC-32": [32, 0x04C11DB7n, 0xFFFFFFFFn, true, true, 0xFFFFFFFFn],
  "CRC-32/AAL5": [32, 0x04C11DB7n, 0xFFFFFFFFn, false, false, 0xFFFFFFFFn],
  "CRC-32/ADCCP": [32, 0x04C11DB7n, 0xFFFFFFFFn, true, true, 0xFFFFFFFFn],
  "CRC-32/AIXM": [32, 0x814141ABn, 0x00000000n, false, false, 0x00000000n],
  "CRC-32/AUTOSAR": [32, 0xF4ACFB13n, 0xFFFFFFFFn, true, true, 0xFFFFFFFFn],
  "CRC-32/BASE91-C": [32, 0x1EDC6F41n, 0xFFFFFFFFn, true, true, 0xFFFFFFFFn],
  "CRC-32/BASE91-D": [32, 0xA833982Bn, 0xFFFFFFFFn, true, true, 0xFFFFFFFFn],
  "CRC-32/BZIP2": [32, 0x04C11DB7n, 0xFFFFFFFFn, false, false, 0xFFFFFFFFn],
  "CRC-32/C": [32, 0x1EDC6F41n, 0xFFFFFFFFn, true, true, 0xFFFFFFFFn],
  "CRC-32/CASTAGNOLI": [32, 0x1EDC6F41n, 0xFFFFFFFFn, true, true, 0xFFFFFFFFn],
  "CRC-32/CD-ROM-EDC": [32, 0x8001801Bn, 0x00000000n, true, true, 0x00000000n],
  "CRC-32/CKSUM": [32, 0x04C11DB7n, 0x00000000n, false, false, 0xFFFFFFFFn],
  "CRC-32/D": [32, 0xA833982Bn, 0xFFFFFFFFn, true, true, 0xFFFFFFFFn],
  "CRC-32/DECT-B": [32, 0x04C11DB7n, 0xFFFFFFFFn, false, false, 0xFFFFFFFFn],
  "CRC-32/INTERLAKEN": [32, 0x1EDC6F41n, 0xFFFFFFFFn, true, true, 0xFFFFFFFFn],
  "CRC-32/ISCSI": [32, 0x1EDC6F41n, 0xFFFFFFFFn, true, true, 0xFFFFFFFFn],
  "CRC-32/ISO-HDLC": [32, 0x04C11DB7n, 0xFFFFFFFFn, true, true, 0xFFFFFFFFn],
  "CRC-32/JAMCRC": [32, 0x04C11DB7n, 0xFFFFFFFFn, true, true, 0x00000000n],
  "CRC-32/MEF": [32, 0x741B8CD7n, 0xFFFFFFFFn, true, true, 0x00000000n],
  "CRC-32/MPEG-2": [32, 0x04C11DB7n, 0xFFFFFFFFn, false, false, 0x00000000n],
  "CRC-32/NVME": [32, 0x1EDC6F41n, 0xFFFFFFFFn, true, true, 0xFFFFFFFFn],
  "CRC-32/PKZIP": [32, 0x04C11DB7n, 0xFFFFFFFFn, true, true, 0xFFFFFFFFn],
  "CRC-32/POSIX": [32, 0x04C11DB7n, 0x00000000n, false, false, 0xFFFFFFFFn],
  "CRC-32/Q": [32, 0x814141ABn, 0x00000000n, false, false, 0x00000000n],
  "CRC-32/SATA": [32, 0x04C11DB7n, 0x52325032n, false, false, 0x00000000n],
  "CRC-32/V-42": [32, 0x04C11DB7n, 0xFFFFFFFFn, true, true, 0xFFFFFFFFn],
  "CRC-32/XFER": [32, 0x000000AFn, 0x00000000n, false, false, 0x00000000n],
  "CRC-32/XZ": [32, 0x04C11DB7n, 0xFFFFFFFFn, true, true, 0xFFFFFFFFn],
  "CRC-40/GSM": [40, 0x0004820009n, 0x0000000000n, false, false, 0xFFFFFFFFFFn],
  "CRC-64/ECMA-182": [64, 0x42F0E1EBA9EA3693n, 0x0000000000000000n, false, false, 0x0000000000000000n],
  "CRC-64/GO-ECMA": [64, 0x42F0E1EBA9EA3693n, 0xFFFFFFFFFFFFFFFFn, true, true, 0xFFFFFFFFFFFFFFFFn],
  "CRC-64/GO-ISO": [64, 0x000000000000001Bn, 0xFFFFFFFFFFFFFFFFn, true, true, 0xFFFFFFFFFFFFFFFFn],
  "CRC-64/MS": [64, 0x259C84CBA6426349n, 0xFFFFFFFFFFFFFFFFn, true, true, 0x0000000000000000n],
  "CRC-64/NVME": [64, 0xAD93D23594C93659n, 0xFFFFFFFFFFFFFFFFn, true, true, 0xFFFFFFFFFFFFFFFFn],
  "CRC-64/REDIS": [64, 0xAD93D23594C935A9n, 0x0000000000000000n, true, true, 0x0000000000000000n],
  "CRC-64/WE": [64, 0x42F0E1EBA9EA3693n, 0xFFFFFFFFFFFFFFFFn, false, false, 0xFFFFFFFFFFFFFFFFn],
  "CRC-64/XZ": [64, 0x42F0E1EBA9EA3693n, 0xFFFFFFFFFFFFFFFFn, true, true, 0xFFFFFFFFFFFFFFFFn],
  "CRC-82/DARC": [82, 0x0308C0111011401440411n, 0x000000000000000000000n, true, true, 0x000000000000000000000n],
};

const CHECKSUM_ORDER = [
  "CRC-3/GSM", // crc
  "CRC-3/ROHC", // crc
  "CRC-4/G-704", // crc
  "CRC-4/INTERLAKEN", // crc
  "CRC-4/ITU", // crc
  "CRC-5/EPC", // crc
  "CRC-5/EPC-C1G2", // crc
  "CRC-5/G-704", // crc
  "CRC-5/ITU", // crc
  "CRC-5/USB", // crc
  "CRC-6/CDMA2000-A", // crc
  "CRC-6/CDMA2000-B", // crc
  "CRC-6/DARC", // crc
  "CRC-6/G-704", // crc
  "CRC-6/GSM", // crc
  "CRC-6/ITU", // crc
  "CRC-7/MMC", // crc
  "CRC-7/ROHC", // crc
  "CRC-7/UMTS", // crc
  "CRC-8", // crc
  "CRC-8/8H2F", // crc
  "CRC-8/AES", // crc
  "CRC-8/AUTOSAR", // crc
  "CRC-8/BLUETOOTH", // crc
  "CRC-8/CDMA2000", // crc
  "CRC-8/DARC", // crc
  "CRC-8/DVB-S2", // crc
  "CRC-8/EBU", // crc
  "CRC-8/GSM-A", // crc
  "CRC-8/GSM-B", // crc
  "CRC-8/HITAG", // crc
  "CRC-8/I-432-1", // crc
  "CRC-8/I-CODE", // crc
  "CRC-8/ITU", // crc
  "CRC-8/LTE", // crc
  "CRC-8/MAXIM", // crc
  "CRC-8/MAXIM-DOW", // crc
  "CRC-8/MIFARE-MAD", // crc
  "CRC-8/NRSC-5", // crc
  "CRC-8/OPENSAFETY", // crc
  "CRC-8/ROHC", // crc
  "CRC-8/SAE-J1850", // crc
  "CRC-8/SAE-J1850-ZERO", // crc
  "CRC-8/SMBUS", // crc
  "CRC-8/TECH-3250", // crc
  "CRC-8/WCDMA", // crc
  "Fletcher-8", // fletcher8
  "CRC-10/ATM", // crc
  "CRC-10/CDMA2000", // crc
  "CRC-10/GSM", // crc
  "CRC-10/I-610", // crc
  "CRC-11/FLEXRAY", // crc
  "CRC-11/UMTS", // crc
  "CRC-12/3GPP", // crc
  "CRC-12/CDMA2000", // crc
  "CRC-12/DECT", // crc
  "CRC-12/GSM", // crc
  "CRC-12/UMTS", // crc
  "CRC-13/BBC", // crc
  "CRC-14/DARC", // crc
  "CRC-14/GSM", // crc
  "CRC-15/CAN", // crc
  "CRC-15/MPT1327", // crc
  "CRC-16", // crc
  "CRC-16/A", // crc
  "CRC-16/ACORN", // crc
  "CRC-16/ARC", // crc
  "CRC-16/AUG-CCITT", // crc
  "CRC-16/AUTOSAR", // crc
  "CRC-16/B", // crc
  "CRC-16/BLUETOOTH", // crc
  "CRC-16/BUYPASS", // crc
  "CRC-16/CCITT", // crc
  "CRC-16/CCITT-FALSE", // crc
  "CRC-16/CCITT-TRUE", // crc
  "CRC-16/CCITT-ZERO", // crc
  "CRC-16/CDMA2000", // crc
  "CRC-16/CMS", // crc
  "CRC-16/DARC", // crc
  "CRC-16/DDS-110", // crc
  "CRC-16/DECT-R", // crc
  "CRC-16/DECT-X", // crc
  "CRC-16/DNP", // crc
  "CRC-16/EN-13757", // crc
  "CRC-16/EPC", // crc
  "CRC-16/EPC-C1G2", // crc
  "CRC-16/GENIBUS", // crc
  "CRC-16/GSM", // crc
  "CRC-16/I-CODE", // crc
  "CRC-16/IBM", // crc
  "CRC-16/IBM-3740", // crc
  "CRC-16/IBM-SDLC", // crc
  "CRC-16/IEC-61158-2", // crc
  "CRC-16/ISO-HDLC", // crc
  "CRC-16/ISO-IEC-14443-3-A", // crc
  "CRC-16/ISO-IEC-14443-3-B", // crc
  "CRC-16/KERMIT", // crc
  "CRC-16/LHA", // crc
  "CRC-16/LJ1200", // crc
  "CRC-16/LTE", // crc
  "CRC-16/M17", // crc
  "CRC-16/MAXIM", // crc
  "CRC-16/MAXIM-DOW", // crc
  "CRC-16/MCRF4XX", // crc
  "CRC-16/MODBUS", // crc
  "CRC-16/NRSC-5", // crc
  "CRC-16/OPENSAFETY-A", // crc
  "CRC-16/OPENSAFETY-B", // crc
  "CRC-16/PROFIBUS", // crc
  "CRC-16/RIELLO", // crc
  "CRC-16/SPI-FUJITSU", // crc
  "CRC-16/T10-DIF", // crc
  "CRC-16/TELEDISK", // crc
  "CRC-16/TMS37157", // crc
  "CRC-16/UMTS", // crc
  "CRC-16/USB", // crc
  "CRC-16/V-41-LSB", // crc
  "CRC-16/V-41-MSB", // crc
  "CRC-16/VERIFONE", // crc
  "CRC-16/X-25", // crc
  "CRC-16/XMODEM", // crc
  "CRC-16/ZMODEM", // crc
  "Fletcher-16", // fletcher16
  "CRC-17/CAN-FD", // crc
  "CRC-21/CAN-FD", // crc
  "CRC-24/BLE", // crc
  "CRC-24/FLEXRAY-A", // crc
  "CRC-24/FLEXRAY-B", // crc
  "CRC-24/INTERLAKEN", // crc
  "CRC-24/LTE-A", // crc
  "CRC-24/LTE-B", // crc
  "CRC-24/OPENPGP", // crc
  "CRC-24/OS-9", // crc
  "CRC-30/CDMA", // crc
  "CRC-31/PHILIPS", // crc
  "Adler-32", // adler32
  "CRC-32", // crc
  "CRC-32/AAL5", // crc
  "CRC-32/ADCCP", // crc
  "CRC-32/AIXM", // crc
  "CRC-32/AUTOSAR", // crc
  "CRC-32/BASE91-C", // crc
  "CRC-32/BASE91-D", // crc
  "CRC-32/BZIP2", // crc
  "CRC-32/C", // crc
  "CRC-32/CASTAGNOLI", // crc
  "CRC-32/CD-ROM-EDC", // crc
  "CRC-32/CKSUM", // crc
  "CRC-32/D", // crc
  "CRC-32/DECT-B", // crc
  "CRC-32/INTERLAKEN", // crc
  "CRC-32/ISCSI", // crc
  "CRC-32/ISO-HDLC", // crc
  "CRC-32/JAMCRC", // crc
  "CRC-32/MEF", // crc
  "CRC-32/MPEG-2", // crc
  "CRC-32/NVME", // crc
  "CRC-32/PKZIP", // crc
  "CRC-32/POSIX", // crc
  "CRC-32/Q", // crc
  "CRC-32/SATA", // crc
  "CRC-32/V-42", // crc
  "CRC-32/XFER", // crc
  "CRC-32/XZ", // crc
  "Fletcher-32", // fletcher32
  "CRC-40/GSM", // crc
  "CRC-64/ECMA-182", // crc
  "CRC-64/GO-ECMA", // crc
  "CRC-64/GO-ISO", // crc
  "CRC-64/MS", // crc
  "CRC-64/NVME", // crc
  "CRC-64/REDIS", // crc
  "CRC-64/WE", // crc
  "CRC-64/XZ", // crc
  "Fletcher-64", // fletcher64
  "CRC-82/DARC", // crc
];

function reflectData(data, reflect) {
  let value = 0n;
  for (let bit = 0n; bit < reflect; bit++) {
    if ((data & 1n) === 1n) value |= (1n << ((reflect - 1n) - bit));
    data >>= 1n;
  }
  return value;
}

function generateTable(width, poly, MASK, TOP_BIT) {
  const table = new Array(256);
  for (let byte = 0n; byte < 256n; byte++) {
    let value = ((byte << (width - 8n)) & MASK);
    for (let bit = 0n; bit < 8n; bit++) {
      value = (value & TOP_BIT) === 0n
        ? ((value << 1n) & MASK)
        : (((value << 1n) & MASK) ^ poly);
    }
    table[Number(byte)] = value;
  }
  return table;
}

function crcBigInt(width, input, poly, init, reflectIn, reflectOut, xorOut) {
  const w = BigInt(width);
  const TOP_BIT = 1n << (w - 1n);
  const MASK = (1n << w) - 1n;
  let remainder = init & MASK;
  const p = poly & MASK;
  if (w < 8n) {
    for (let byte of input) {
      let b = BigInt(byte);
      if (reflectIn) b = reflectData(b, 8n);
      for (let i = 0x80n; i !== 0n; i >>= 1n) {
        let bit = remainder & TOP_BIT;
        remainder = (remainder << 1n) & MASK;
        if ((b & i) !== 0n) bit ^= TOP_BIT;
        if (bit !== 0n) remainder ^= p;
      }
    }
  } else {
    const TABLE = generateTable(w, p, MASK, TOP_BIT);
    for (let byte of input) {
      let b = BigInt(byte);
      if (reflectIn) b = reflectData(b, 8n);
      remainder ^= (b << (w - 8n)) & MASK;
      const index = remainder >> (w - 8n);
      remainder = (remainder << 8n) & MASK;
      remainder ^= TABLE[Number(index)];
    }
  }
  if (reflectOut) remainder = reflectData(remainder, w);
  return (remainder ^ (xorOut & MASK)) & MASK;
}

function crcValue(width, input, poly, init, reflectIn, reflectOut, xorOut) {
  const val = crcBigInt(width, input, poly, init, reflectIn, reflectOut, xorOut);
  return val.toString(16).padStart(Math.ceil(Number(width) / 4), "0");
}

function bytesToHexLower(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += bytes[i].toString(16).padStart(2, "0");
  return s;
}

function decodeBigEndianOrLe(bytes, offset, len, endian) {
  let v = 0n;
  if (endian === "le") {
    for (let i = len - 1; i >= 0; i--) v = (v << 8n) | BigInt(bytes[offset + i]);
  } else {
    for (let i = 0; i < len; i++) v = (v << 8n) | BigInt(bytes[offset + i]);
  }
  return v;
}

function encodeBigEndianOrLe(val, len, endian) {
  const out = new Uint8Array(len);
  if (endian === "le") {
    for (let i = 0; i < len; i++) out[i] = Number((val >> BigInt(i * 8)) & 0xffn);
  } else {
    for (let i = 0; i < len; i++) out[len - 1 - i] = Number((val >> BigInt(i * 8)) & 0xffn);
  }
  return out;
}

function parseHexBig(raw) {
  if (typeof raw === "bigint") return raw;
  if (typeof raw === "number") return BigInt(raw >>> 0);
  const s = String(raw ?? "0").trim().replace(/^0x/i, "");
  if (!s) return 0n;
  if (!/^[0-9a-fA-F]+$/.test(s)) throw new Error("CRC 十六进制参数非法：" + raw);
  return BigInt("0x" + s);
}

function resolveSpecForFix(opts = {}) {
  const algo = opts.algorithm || opts.preset || "CRC-32/ISO-HDLC";
  if (algo === "Custom" || algo === "custom") {
    const width = Number(opts.width);
    if (!Number.isInteger(width) || width < 8) throw new Error("CRC 纠错 Custom：width 须为 ≥8 的整数");
    return {
      name: `Custom-${width}`,
      width,
      poly: parseHexBig(opts.poly),
      init: parseHexBig(opts.init),
      refIn: Boolean(opts.refIn),
      refOut: Boolean(opts.refOut),
      xorOut: parseHexBig(opts.xorOut),
    };
  }
  const spec = CRC_TABLE[algo];
  if (!spec) throw new Error("CRC 纠错：未知算法 " + algo);
  if (spec[0] < 8) throw new Error(`CRC 纠错要求位宽 ≥8，当前 ${algo} 仅 ${spec[0]} 位`);
  return {
    name: algo,
    width: spec[0],
    poly: spec[1],
    init: spec[2],
    refIn: spec[3],
    refOut: spec[4],
    xorOut: spec[5],
  };
}

function parseInputForFix(input, inputMode = "auto") {
  if (input instanceof Uint8Array) return input;
  if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  const s = String(input ?? "").trim();
  if (!s) throw new Error("CRC 纠错输入为空");
  if (inputMode === "text") return new TextEncoder().encode(String(input ?? ""));
  const clean = s.replace(/^0x/i, "").replace(/\s+/g, "");
  if (inputMode === "hex" || (/^[0-9a-fA-F]+$/.test(clean) && clean.length % 2 === 0)) {
    if (!/^[0-9a-fA-F]*$/.test(clean) || clean.length % 2) throw new Error("CRC 纠错：hex 输入非法（须偶数长度纯 hex）");
    const out = new Uint8Array(clean.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    return out;
  }
  return new TextEncoder().encode(String(input ?? ""));
}

/**
 * 覆盖全部 171 个预设（width >= 8）的 BigInt CRC 单/双字节损坏定位与纠错。
 */
function crcErrorFix(input, opts = {}) {
  const bytes = parseInputForFix(input, opts.inputMode || "auto");
  const spec = resolveSpecForFix(opts);
  const w = BigInt(spec.width);
  const TOP_BIT = 1n << (w - 1n);
  const MASK = (1n << w) - 1n;
  const crcBytes = Math.ceil(spec.width / 8);
  const hexChars = Math.ceil(spec.width / 4);
  const endian = String(opts.endian || "be").toLowerCase() === "le" ? "le" : "be";
  const maxErrors = Number(opts.maxErrors) === 2 ? 2 : 1;
  const maxLen = Number.isInteger(opts.maxLen) && opts.maxLen > 0
    ? opts.maxLen
    : (maxErrors === 2 ? 256 : 4096);
  const maxCandidates = Number.isInteger(opts.maxCandidates) && opts.maxCandidates > 0 ? opts.maxCandidates : 100;
  const includeCrcBytes = opts.includeCrcBytes !== false;

  const hasExplicitTarget = opts.targetCrc !== undefined && opts.targetCrc !== null && String(opts.targetCrc).trim() !== "";
  let payload;
  let targetCrc;
  let hasEmbeddedCrc = false;
  if (hasExplicitTarget) {
    payload = bytes;
    targetCrc = parseHexBig(opts.targetCrc) & MASK;
  } else {
    if (bytes.length <= crcBytes) {
      throw new Error(`数据包长度 (${bytes.length}B) 须大于 CRC 字节宽度 (${crcBytes}B)`);
    }
    hasEmbeddedCrc = true;
    payload = bytes.subarray(0, bytes.length - crcBytes);
    targetCrc = decodeBigEndianOrLe(bytes, bytes.length - crcBytes, crcBytes, endian) & MASK;
  }

  if (payload.length > maxLen) {
    throw new Error(`Payload 长度 (${payload.length}B) 超过 ${maxErrors} 字节纠错长度护栏 (${maxLen}B)`);
  }

  const actualCrc = crcBigInt(spec.width, payload, spec.poly, spec.init, spec.refIn, spec.refOut, spec.xorOut);
  const syndrome = (actualCrc ^ targetCrc) & MASK;
  const targetCrcHex = targetCrc.toString(16).padStart(hexChars, "0");
  const actualCrcHex = actualCrc.toString(16).padStart(hexChars, "0");

  if (syndrome === 0n) {
    return {
      valid: true,
      algorithm: spec.name,
      crcWidth: spec.width,
      crcBytes,
      endian,
      hasEmbeddedCrc,
      targetCrc,
      targetCrcHex,
      actualCrc,
      actualCrcHex,
      maxErrors,
      truncated: false,
      candidates: [],
      payloadHex: bytesToHexLower(payload),
      fullHex: bytesToHexLower(bytes),
    };
  }

  const TABLE = generateTable(w, spec.poly & MASK, MASK, TOP_BIT);
  const payloadLen = payload.length;
  const candidates = [];
  let truncated = false;

  const pushCandidate = (fixes) => {
    if (candidates.length >= maxCandidates) { truncated = true; return false; }
    const fixedBytes = new Uint8Array(bytes);
    for (const f of fixes) fixedBytes[f.offset] = f.newByte;
    const fixedPayload = hasEmbeddedCrc ? fixedBytes.subarray(0, payloadLen) : fixedBytes;
    const expected = hasEmbeddedCrc
      ? decodeBigEndianOrLe(fixedBytes, payloadLen, crcBytes, endian) & MASK
      : targetCrc;
    const verify = crcBigInt(spec.width, fixedPayload, spec.poly, spec.init, spec.refIn, spec.refOut, spec.xorOut);
    if (verify !== expected) return true;
    const sortedFixes = fixes.slice().sort((a, b) => a.offset - b.offset);
    candidates.push({
      errors: sortedFixes.length,
      offset: sortedFixes[0].offset,
      oldByte: sortedFixes[0].oldByte,
      newByte: sortedFixes[0].newByte,
      inChecksum: sortedFixes.some((f) => f.inChecksum),
      fixes: sortedFixes,
      fixedBytes,
      fixedHex: bytesToHexLower(fixedBytes),
      payloadBytes: fixedPayload.slice(),
      payloadHex: bytesToHexLower(fixedPayload),
      crcHex: verify.toString(16).padStart(hexChars, "0"),
    });
    return candidates.length < maxCandidates;
  };

  const basisRaw = new Array(8);
  const basisOut = new Array(8);
  const eff = new Array(256);
  const posEffects = maxErrors === 2 ? new Array(payloadLen) : null;
  const mitmMap = maxErrors === 2 ? new Map() : null;

  for (let bit = 0; bit < 8; bit++) {
    const d = BigInt(1 << bit);
    const inp = spec.refIn ? Number(reflectData(d, 8n)) : (1 << bit);
    basisRaw[bit] = TABLE[inp];
  }

  for (let pos = payloadLen - 1; pos >= 0; pos--) {
    for (let bit = 0; bit < 8; bit++) {
      basisOut[bit] = spec.refOut ? reflectData(basisRaw[bit], w) : basisRaw[bit];
    }
    eff[0] = 0n;
    for (let bit = 0; bit < 8; bit++) {
      const step = 1 << bit;
      const bVal = basisOut[bit];
      for (let k = 0; k < step; k++) eff[step | k] = eff[k] ^ bVal;
    }

    for (let d = 1; d < 256; d++) {
      if (eff[d] === syndrome) {
        const oldByte = payload[pos];
        pushCandidate([{ offset: pos, oldByte, newByte: oldByte ^ d, inChecksum: false }]);
        if (truncated) break;
      }
    }

    if (maxErrors === 2) posEffects[pos] = eff.slice();

    if (pos > 0) {
      for (let bit = 0; bit < 8; bit++) {
        const cur = basisRaw[bit];
        const idx = Number(cur >> (w - 8n));
        basisRaw[bit] = ((cur << 8n) & MASK) ^ TABLE[idx];
      }
    }
  }

  if (hasEmbeddedCrc && includeCrcBytes && !truncated) {
    const actualBytes = encodeBigEndianOrLe(actualCrc, crcBytes, endian);
    const storedBytes = bytes.subarray(payloadLen);
    const diffs = [];
    for (let i = 0; i < crcBytes; i++) {
      if (actualBytes[i] !== storedBytes[i]) {
        diffs.push({ offset: payloadLen + i, oldByte: storedBytes[i], newByte: actualBytes[i], inChecksum: true });
      }
    }
    if (diffs.length === 1) pushCandidate(diffs);
  }

  if (maxErrors === 2 && !truncated) {
    for (let pos = payloadLen - 1; pos >= 0 && !truncated; pos--) {
      const curEff = posEffects[pos];
      for (let d = 1; d < 256 && !truncated; d++) {
        const need = (syndrome ^ curEff[d]) & MASK;
        const list = mitmMap.get(need);
        if (list) {
          const old1 = payload[pos];
          const new1 = old1 ^ d;
          for (let li = 0; li < list.length; li++) {
            const p2 = list[li];
            const old2 = payload[p2.pos];
            if (!pushCandidate([
              { offset: pos, oldByte: old1, newByte: new1, inChecksum: false },
              { offset: p2.pos, oldByte: old2, newByte: old2 ^ p2.d, inChecksum: false },
            ])) break;
          }
        }
      }
      for (let d = 1; d < 256; d++) {
        const key = curEff[d];
        let arr = mitmMap.get(key);
        if (!arr) { arr = []; mitmMap.set(key, arr); }
        arr.push({ pos, d });
      }
    }

    if (hasEmbeddedCrc && includeCrcBytes && !truncated) {
      const storedBytes = bytes.subarray(payloadLen);
      for (let ci = 0; ci < crcBytes && !truncated; ci++) {
        const bitShift = BigInt(endian === "le" ? ci * 8 : (crcBytes - 1 - ci) * 8);
        for (let cd = 1; cd < 256 && !truncated; cd++) {
          const crcDelta = (BigInt(cd) << bitShift) & MASK;
          if (crcDelta === 0n) continue;
          const need = (syndrome ^ crcDelta) & MASK;
          const list = mitmMap.get(need);
          if (list) {
            const oldC = storedBytes[ci];
            const newC = oldC ^ cd;
            for (let li = 0; li < list.length; li++) {
              const p1 = list[li];
              const old1 = payload[p1.pos];
              if (!pushCandidate([
                { offset: p1.pos, oldByte: old1, newByte: old1 ^ p1.d, inChecksum: false },
                { offset: payloadLen + ci, oldByte: oldC, newByte: newC, inChecksum: true },
              ])) break;
            }
          }
        }
      }
      if (!truncated) {
        const actualBytes = encodeBigEndianOrLe(actualCrc, crcBytes, endian);
        const diffs = [];
        for (let i = 0; i < crcBytes; i++) {
          if (actualBytes[i] !== storedBytes[i]) {
            diffs.push({ offset: payloadLen + i, oldByte: storedBytes[i], newByte: actualBytes[i], inChecksum: true });
          }
        }
        if (diffs.length === 2) pushCandidate(diffs);
      }
    }
  }

  candidates.sort((a, b) => (a.errors - b.errors) || (a.offset - b.offset) || (a.newByte - b.newByte));

  return {
    valid: false,
    algorithm: spec.name,
    crcWidth: spec.width,
    crcBytes,
    endian,
    hasEmbeddedCrc,
    targetCrc,
    targetCrcHex,
    actualCrc,
    actualCrcHex,
    maxErrors,
    truncated,
    candidates,
  };
}

function formatCrcFixText(res) {
  const lines = [
    `=== CRC Checksum 损坏定位与纠错 (${res.algorithm}, width=${res.crcWidth}, endian=${res.endian}, maxErrors=${res.maxErrors}) ===`,
    `期望 CRC: 0x${res.targetCrcHex} | 实算 CRC: 0x${res.actualCrcHex}`,
  ];
  if (res.valid) {
    lines.push("✓ 校验完全通过（0 字节损坏），无需修复。");
    lines.push(`Payload Hex: ${res.payloadHex}`);
    return lines.join("\n");
  }
  lines.push(`匹配候选数: ${res.candidates.length}${res.truncated ? "（已达上限截断）" : ""}`);
  if (res.candidates.length === 0) {
    lines.push("✗ 未找到符合条件的单/双字节修复方案。");
    return lines.join("\n");
  }
  lines.push("");
  res.candidates.forEach((c, idx) => {
    const desc = c.fixes.map((f) => {
      const o = f.oldByte.toString(16).padStart(2, "0");
      const n = f.newByte.toString(16).padStart(2, "0");
      return `offset=${f.offset}${f.inChecksum ? "(CRC)" : ""}: 0x${o} -> 0x${n}`;
    }).join(" ; ");
    lines.push(`[#${idx + 1}] (${c.errors}B) ${desc}`);
    lines.push(`  Payload Hex: ${c.payloadHex}`);
    lines.push(`  Full Hex:    ${c.fixedHex}`);
    lines.push(`  Verified CRC: 0x${c.crcHex}`);
  });
  return lines.join("\n");
}

function toBytes(t, p) {
  const raw = p && p.rawBytes;
  if (raw && (raw instanceof Uint8Array ? raw.length : raw.length)) return raw instanceof Uint8Array ? raw : new Uint8Array(raw);
  const s = String(t == null ? "" : t);
  if (p && p.inputMode === "hex") {
    const clean = s.trim().replace(/^0x/i, "").replace(/\s+/g, "");
    if (!/^[0-9a-fA-F]*$/.test(clean) || clean.length % 2) throw new Error("CRC：hex 输入非法（须偶数长度纯 hex）");
    const out = new Uint8Array(clean.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    return out;
  }
  return new TextEncoder().encode(s);
}

function fletcher8(bytes) {
  let a = 0, b = 0;
  for (const x of bytes) { a = (a + x) % 0xf; b = (b + a) % 0xf; }
  return ((b << 4) | a).toString(16).padStart(2, "0");
}
function fletcher16(bytes) {
  let a = 0, b = 0;
  for (const x of bytes) { a = (a + x) % 0xff; b = (b + a) % 0xff; }
  return ((b << 8) | a).toString(16).padStart(4, "0");
}
function fletcher32(bytes) {
  let a = 0, b = 0;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let i = 0;
  for (; i < bytes.length - 1; i += 2) { a = (a + dv.getUint16(i, true)) % 0xffff; b = (b + a) % 0xffff; }
  if (bytes.length % 2 !== 0) { a = (a + bytes[bytes.length - 1]) % 0xffff; b = (b + a) % 0xffff; }
  return (((b << 16) | a) >>> 0).toString(16).padStart(8, "0");
}
function fletcher64(bytes) {
  let a = 0n, b = 0n;
  const MOD = 0xffffffffn;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let i = 0;
  for (; i < bytes.length - 3; i += 4) { a = (a + BigInt(dv.getUint32(i, true))) % MOD; b = (b + a) % MOD; }
  const rem = bytes.length % 4;
  if (rem !== 0) {
    let last = 0;
    for (let k = 0; k < rem; k++) last = (last << 8) | bytes[bytes.length - 1 - k];
    a = (a + BigInt(last >>> 0)) % MOD;
    b = (b + a) % MOD;
  }
  return b.toString(16).padStart(8, "0") + a.toString(16).padStart(8, "0");
}
function adler32(bytes) {
  let a = 1, b = 0;
  for (const x of bytes) { a += x; b += a; }
  a %= 65521; b %= 65521;
  return (((b << 16) | a) >>> 0).toString(16).padStart(8, "0");
}

const ALGO_NAMES = ["Custom", ...Object.keys(CRC_TABLE)];
const LENGTHS = ["All", "3", "4", "5", "6", "7", "8", "10", "11", "12", "13", "14", "15", "16", "17", "21", "24", "30", "31", "32", "40", "64", "82"];

register({
  id: "crcChecksum",
  ioPresentation: {"version":1,"input":{"run":{"owner":"operation","defaultView":"text","parameter":"inputMode"}}},
  metadataVersion: 1,
  actionKind: "hash",
  actionVerbs: {"run":"calculate"},
  tags: ["domain:cryptography","purpose:integrity","data:bytes"],
  cat: "hash",
  name: "CRC Checksum（全预设）",
  desc: "标准 CRC 校验与单/双字节纠错：171 个常用命名 CRC 预设 + Custom（width/poly/init/refIn/refOut/xorOut），BigInt 支持 3–82 位宽度，输出小写 hex；可选单/双字节损坏定位与修复。",
  acceptsBytes: true,
  params: [
    { key: "algorithm", label: "算法", labelKey: "op.crcChecksum.param.algorithm", type: "select", default: "CRC-32/ISO-HDLC", options: ALGO_NAMES },
    { key: "width", label: "宽度（位）", labelKey: "op.crcChecksum.param.width", type: "text", default: "0", placeholder: "Custom 时生效" },
    { key: "poly", label: "多项式（hex）", labelKey: "op.crcChecksum.param.poly", type: "text", default: "0", placeholder: "如 04C11DB7" },
    { key: "init", label: "初始值（hex）", labelKey: "op.crcChecksum.param.init", type: "text", default: "0", placeholder: "如 FFFFFFFF" },
    { key: "refIn", label: "反射输入", labelKey: "op.crcChecksum.param.refIn", type: "bool", default: false },
    { key: "refOut", label: "反射输出", labelKey: "op.crcChecksum.param.refOut", type: "bool", default: false },
    { key: "xorOut", label: "输出异或值（hex）", labelKey: "op.crcChecksum.param.xorOut", type: "text", default: "0", placeholder: "如 FFFFFFFF" },
    { key: "inputMode", label: "输入编码", type: "select", default: "auto", options: [
      { value: "auto", label: "自动（真字节 / UTF-8 文本）" },
      { value: "text", label: "UTF-8 文本" },
      { value: "hex", label: "Hex" },
    ] },
    { key: "mode", label: "模式", type: "select", default: "calc", options: [
      { value: "calc", label: "计算校验值（默认）" },
      { value: "fix1Byte", label: "单字节损坏定位与纠错 (1B)" },
      { value: "fix2Byte", label: "双字节损坏定位与纠错 (限长 ≤256B)" },
    ] },
    { key: "endian", label: "尾校验字节序（纠错模式）", type: "select", default: "be", options: [
      { value: "be", label: "大端 (Big-Endian)" },
      { value: "le", label: "小端 (Little-Endian)" },
    ] },
    { key: "targetCrc", label: "目标 CRC（纠错模式可选，留空取末尾字节）", type: "text", default: "", placeholder: "hex，如 2912；留空则取数据包末尾字节" },
  ],
  run: (t, p = {}) => {
    if (p.mode === "fix1Byte" || p.mode === "fix2Byte") {
      const raw = p && p.rawBytes;
      const bytes = (raw && raw.length) ? (raw instanceof Uint8Array ? raw : new Uint8Array(raw)) : parseInputForFix(t, p.inputMode || "auto");
      const res = crcErrorFix(bytes, {
        algorithm: p.algorithm || "CRC-32/ISO-HDLC",
        width: p.width,
        poly: p.poly,
        init: p.init,
        refIn: p.refIn,
        refOut: p.refOut,
        xorOut: p.xorOut,
        endian: p.endian || "be",
        targetCrc: p.targetCrc,
        maxErrors: p.mode === "fix2Byte" ? 2 : 1,
      });
      return formatCrcFixText(res);
    }
    const bytes = toBytes(t, p);
    if (p.algorithm === "Custom") {
      const width = Number(p.width);
      if (!Number.isInteger(width) || width < 1) throw new Error("CRC Custom：width 须为正整数");
      const poly = BigInt("0x" + String(p.poly || "0").replace(/^0x/i, ""));
      const init = BigInt("0x" + String(p.init || "0").replace(/^0x/i, ""));
      const xorOut = BigInt("0x" + String(p.xorOut || "0").replace(/^0x/i, ""));
      return crcValue(width, bytes, poly, init, !!p.refIn, !!p.refOut, xorOut);
    }
    const spec = CRC_TABLE[p.algorithm || "CRC-32/ISO-HDLC"];
    if (!spec) throw new Error("CRC：未知算法 " + p.algorithm);
    return crcValue(spec[0], bytes, spec[1], spec[2], spec[3], spec[4], spec[5]);
  },
});

register({
  id: "generateAllChecksums",
  ioPresentation: {"version":1,"input":{"run":{"owner":"operation","defaultView":"text","parameter":"inputMode"}}},
  metadataVersion: 1,
  actionKind: "hash",
  actionVerbs: {"run":"hashAll"},
  tags: ["domain:cryptography","purpose:integrity","data:bytes"],
  cat: "hash",
  name: "Generate all checksums（全量校验）",
  desc: "按标准位宽顺序输出 171 个 CRC + Fletcher-8/16/32/64 + Adler-32，支持位宽过滤与名称开关。",
  acceptsBytes: true,
  params: [
    { key: "length", label: "长度（位）", labelKey: "op.generateAllChecksums.param.length", type: "select", default: "All", options: LENGTHS },
    { key: "includeNames", label: "包含名称", labelKey: "op.generateAllChecksums.param.includeNames", type: "bool", default: true },
    { key: "inputMode", label: "输入编码", type: "select", default: "auto", options: [
      { value: "auto", label: "自动（真字节 / UTF-8 文本）" },
      { value: "text", label: "UTF-8 文本" },
      { value: "hex", label: "Hex" },
    ] },
  ],
  run: (t, p = {}) => {
    const bytes = toBytes(t, p);
    const length = String(p.length || "All");
    const includeNames = p.includeNames !== false;
    let out = "";
    for (const name of CHECKSUM_ORDER) {
      const m = name.match(/-(\d{1,2})(\/|$)/);
      const bits = m ? m[1] : "";
      if (length !== "All" && length !== bits) continue;
      let value;
      const spec = CRC_TABLE[name];
      if (spec) value = crcValue(spec[0], bytes, spec[1], spec[2], spec[3], spec[4], spec[5]);
      else if (name === "Fletcher-8") value = fletcher8(bytes);
      else if (name === "Fletcher-16") value = fletcher16(bytes);
      else if (name === "Fletcher-32") value = fletcher32(bytes);
      else if (name === "Fletcher-64") value = fletcher64(bytes);
      else if (name === "Adler-32") value = adler32(bytes);
      else throw new Error("未知 checksum " + name);
      out += includeNames ? name + ":" + " ".repeat(25 - name.length) + value + "\n" : value + "\n";
    }
    return out;
  },
});

export { crcValue, crcBigInt, crcErrorFix, fletcher8, fletcher16, fletcher32, fletcher64, adler32, CRC_TABLE, CHECKSUM_ORDER };
