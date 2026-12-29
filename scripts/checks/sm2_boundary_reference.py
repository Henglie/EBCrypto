"""Test-only SM2 reference: gmssl 3.2.2 + OpenSSL-backed hashlib SM3."""
import hashlib
import json
import sys
from importlib.metadata import version
from unittest.mock import patch

from gmssl import sm2


def sm3(data):
    return hashlib.new('sm3', data).digest()


def run(row):
    d, k, message = row['d'], row['k'], bytes.fromhex(row['message'])
    signing = row['mode'] == 'sign'
    ref = sm2.CryptSM2(private_key=d, public_key='', mode=int(row['mode'] != 'c1c2c3'))
    public = ref._kg(int(d, 16), ref.ecc_table['g'])
    ref.public_key = public
    result = {'id': row['id'], 'public': public}
    if signing:
        uid = bytes.fromhex(row['uid'])
        params = ''.join(ref.ecc_table[name] for name in ('a', 'b', 'g'))
        za = sm3((len(uid) * 8).to_bytes(2, 'big') + uid + bytes.fromhex(params + public))
        digest = sm3(za + message)
        wire = ref.sign(digest, k)
        result.update(za=za.hex(), wire=wire, self=ref.verify(wire, digest))
        if 'product' in row:
            result['product'] = ref.verify(row['product'], digest)
    else:
        with patch('gmssl.func.random_hex', return_value=k):
            wire = ref.encrypt(message)
        result.update(wire='04' + wire.hex(), self=ref.decrypt(wire).hex())
        if 'product' in row:
            value = bytes.fromhex(row['product'])
            if value[0] != 4:
                raise ValueError('Expected uncompressed SEC1 point')
            result['product'] = ref.decrypt(value[1:]).hex()
    return result


if __name__ == '__main__':
    if version('gmssl') != '3.2.2':
        raise RuntimeError('SM2 test requires gmssl==3.2.2')
    print(json.dumps(list(map(run, json.load(sys.stdin)))))
