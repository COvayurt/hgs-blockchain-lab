#!/bin/sh
set -eu

# These rules belong only to this container's network namespace, never the host.
# Bootstrap is the only root phase; nginx is started only after deny-by-default.
iptables -w -P OUTPUT DROP
ip6tables -w -P OUTPUT DROP
iptables -w -F OUTPUT
ip6tables -w -F OUTPUT

# Resolve exactly the internal API service before turning Docker DNS off.
iptables -w -A OUTPUT -d 127.0.0.1/32 -j ACCEPT
iptables -w -A OUTPUT -d 127.0.0.11/32 -j ACCEPT
api_ip="$(getent hosts api | awk '$1 ~ /^[0-9]+\./ { print $1; exit }')"
printf '%s\n' "$api_ip" | grep -Eq '^([0-9]{1,3}\.){3}[0-9]{1,3}$' || {
  echo 'Internal API address could not be resolved; web remains closed.' >&2
  exit 1
}

iptables -w -F OUTPUT
iptables -w -A OUTPUT -d 127.0.0.11/32 -j REJECT
iptables -w -A OUTPUT -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
iptables -w -A OUTPUT -d 127.0.0.1/32 -j ACCEPT
iptables -w -A OUTPUT -d "$api_ip/32" -p tcp --dport 3000 -j ACCEPT
iptables -w -A OUTPUT -j REJECT
ip6tables -w -A OUTPUT -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
ip6tables -w -A OUTPUT -d ::1/128 -j ACCEPT
ip6tables -w -A OUTPUT -j REJECT

# Use a literal upstream address: no runtime DNS or external DNS forwarding.
sed "s#http://api:3000#http://$api_ip:3000#g" \
  /etc/hgs/server.conf.template > /tmp/hgs-server.conf
printf '{"policy":"deny-external-v1","apiIp":"%s","apiPort":3000}\n' \
  "$api_ip" > /tmp/hgs-network-policy.json

# Drop UID/GID plus effective, ambient, inheritable and bounding capabilities.
# Any error aborts before nginx listens; every restart reapplies the policy.
exec /bin/setpriv --reuid=101 --regid=101 --clear-groups \
  --inh-caps=-all --ambient-caps=-all --bounding-set=-all --no-new-privs \
  nginx -e stderr -g 'daemon off;'
