# Declarative packet decoder dispatch

`src/core/packetDispatch.js` creates instance-local decoder tables. `pcapParse.js` supplies the built-in declarations and uses them for all container and packet-layer dispatch; `pcapDeep.js` inherits the same dispatch through its existing `parseContainer` / `dissectPacket` imports.

## Contract

```js
import { createPacketDispatch } from '../src/core/packetDispatch.js';
import { PACKET_DECODERS, dissectPacket } from '../src/core/pcapParse.js';

const dispatch = createPacketDispatch([
  ...PACKET_DECODERS,
  {
    id: 'local.transport',
    stage: 'transport',
    keys: [253],
    authority: 'RFC 4727: protocol values reserved for experimentation',
    decode: bytes => ({ ok: true, type: 'Experimental', payload: bytes }),
  },
]);
const result = dissectPacket(packet, linkType, dispatch);
```

- Stages: `container`, `link`, `network`, `transport`, `application`.
- Keyed declarations use `keys`, containing nonnegative safe integers or nonempty strings up to 80 characters. Duplicate keys within a stage are rejected, including repeated keys within a declaration.
- Probed declarations use `matches(bytes, context)`. They execute in declaration order until a non-null result whose `ok` is not `false`. The application context contains `transport`; container probes support additional private magic detection without editing the shared detector.
- Every declaration supplies a unique lowercase ASCII ID, decoder function and nonempty authority/source string. At most 256 declarations and 256 keys per declaration. Inputs are validated before use; declaration descriptors and public catalog snapshots are immutable.
- `decode(stage, key, bytes, context)` returns `null` for an unregistered key; existing parser fallback/error behavior remains in the caller. Decoder failures retain their original error semantics. `probe()` returns `null` when none succeeds.
- No global registry, dynamic imports, persistence, network access or automatic plugin code execution. Decoder callbacks are already-trusted code supplied by the caller. A dispatch table is not a sandbox; callbacks remain responsible for bounded work and input validation.

Built-in default behavior stays compatible: existing Ethernet/SLL/loopback/raw, IPv4/IPv6/ARP, TCP/UDP/ICMP, DNS then HTTP decoders are selected from declarations. Previously unsupported link types remain unsupported. Existing raw-IPv4 aliases and ICMPv6 interpretation are retained; this change does not claim to correct or expand those protocol implementations.

`parseContainer(bytes, dispatch)` and `dissectPacket(packet, linkType, dispatch)` accept an optional private dispatch table. Their original argument lists, output shape, packet byte slices, summaries and errors remain compatible. Standard UI/CLI consumers use `DEFAULT_PACKET_DISPATCH` automatically.

## Verification

`node tools/packet_dispatch_check.mjs` checks declaration rejection, immutability, private-instance isolation, ordered probing, extension paths and independent fixed packet fields. It also compares current outputs against the previous source from Git on bounded normal/malformed fixtures; the legacy module registers no operations and runs only the packet parser. Deep-parser consumers are checked through their public decode function. UI checks remain separate from this Node contract suite.
