#!/usr/bin/bash
set -euo pipefail
exec 3<>/dev/tcp/127.0.0.1/8545
body='{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}'
printf 'POST / HTTP/1.0\r\nHost: localhost\r\nContent-Type: application/json\r\nContent-Length: %s\r\nConnection: close\r\n\r\n%s' "${#body}" "$body" >&3
response="$(cat <&3)"
[[ "$response" == *'"result":"0x65596a"'* ]]
