# Ethernet の異常検出のテストデータ（testdata/ethernet_anomaly の eth_anomaly.asc・eth_anomaly.blf）を作る。
# 使い方: python3 eth_anom.py <出力フォルダ>
# 異常検出の Ethernet の 7 項目を、見つかるべきもの（★）と、見つかってはいけない正常なもの（○）の両方で入れる。
# ログは 20 秒まで（A→B の Notification を 1 秒ごとに送り続ける）
import struct, zlib, sys, os
OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
def be16(v): return struct.pack('>H', v & 0xFFFF)
def be32(v): return struct.pack('>I', v & 0xFFFFFFFF)
# A = SOME/IP のサーバー、B = クライアント、T = 診断のテスター、D = DoIP エンティティ（ゲートウェイ 0x1001）、C = フラグメントだけ送る相手
H = {'A': 10, 'B': 20, 'T': 100, 'D': 40, 'C': 30}
def mac(h): return bytes([2, 0, 0, 0, 0, H[h]]) if h != 'MC' else bytes.fromhex('01005e74e0f5')
def ipa(h): return bytes([192, 168, 0, H[h]]) if h != 'MC' else bytes([224, 244, 224, 245])
ipid = [0]
def ip4(src, dst, proto, pl, ident=None, off=0, mf=False):
    if ident is None: ipid[0] += 1; ident = ipid[0]
    return struct.pack('>BBHHHBBH4s4s', 0x45, 0, 20 + len(pl), ident, (0x2000 if mf else 0) | (off >> 3), 64, proto, 0, ipa(src), ipa(dst)) + pl
def udp(sp, dp, pl): return struct.pack('>HHHH', sp, dp, 8 + len(pl), 0) + pl
def tcph(sp, dp, seq, ack, fl, pl=b''): return struct.pack('>HHIIBBHHH', sp, dp, seq, ack, 5 << 4, fl, 64240, 0, 0) + pl
FR = []  # (t, dir, frame)
def add(t, src, dst, l3):
    f = mac(dst) + mac(src) + be16(0x0800) + l3
    FR.append((t, 1 if src in ('B', 'T') else 0, f + b'\0' * max(0, 60 - len(f))))
def su(t, src, dst, pl, sp=30501, dp=30502): add(t, src, dst, ip4(src, dst, 17, udp(sp, dp, pl)))
def someip(svc, mid, cli, ses, mt, pl=b'', rc=0): return be16(svc) + be16(mid) + be32(8 + len(pl)) + be16(cli) + be16(ses) + bytes([1, 1, mt, rc]) + pl
def tpseg(mid, ses, off, more, seg): return someip(0x1234, mid, 0, ses, 0x22, be32(off | (1 if more else 0)) + seg)

# 続く通信: A→B の Notification（0x8001）を 0.5〜19.5 秒に 1 秒ごと
for k in range(20): su(0.5 + k, 'A', 'B', someip(0x1234, 0x8001, 0, k + 1, 0x02, be16(k)))

# --- 1. SOME/IP エラー応答
su(1.000, 'B', 'A', someip(0x1234, 0x0001, 0x10, 1, 0x00, b'\x09'), 30502, 30501)            # SetMode
su(1.003, 'A', 'B', someip(0x1234, 0x0001, 0x10, 1, 0x81, b'', rc=4))                        # ★ Error E_NOT_READY
su(1.100, 'B', 'A', someip(0x1234, 0x0003, 0x10, 2, 0x00), 30502, 30501)
su(1.104, 'A', 'B', someip(0x1234, 0x0003, 0x10, 2, 0x80, b'\x00', rc=1))                    # ★ Response の返り値 E_NOT_OK
su(1.200, 'B', 'A', someip(0x1234, 0x0001, 0x10, 3, 0x00, b'\x01'), 30502, 30501)
su(1.205, 'A', 'B', someip(0x1234, 0x0001, 0x10, 3, 0x80, b'\x00'))                          # ○ 正常な応答

# --- 2. SOME/IP 応答なし（応答待ちの初期値 1 秒）
su(2.000, 'B', 'A', someip(0x1234, 0x0002, 0x22, 5, 0x00), 30502, 30501)                     # ★ 応答なし
su(2.100, 'B', 'A', someip(0x1234, 0x0004, 0x22, 6, 0x00), 30502, 30501)
su(3.600, 'A', 'B', someip(0x1234, 0x0004, 0x22, 6, 0x80))                                   # ★ 1.5 秒後（待ちを過ぎた。待ち 2 秒なら正常）
su(2.200, 'B', 'A', someip(0x1234, 0x0002, 0x22, 7, 0x00), 30502, 30501)
su(2.205, 'A', 'B', someip(0x1234, 0x0002, 0x22, 7, 0x80, be16(215)))                        # ○ 5 ms で応答
su(2.300, 'B', 'A', someip(0x1234, 0x0005, 0x22, 8, 0x01, b'\x01'), 30502, 30501)            # ○ RequestNoReturn
su(2.400, 'B', 'A', someip(0x1234, 0x0002, 0x22, 9, 0x00), 30502, 30501)
su(2.400, 'A', 'B', someip(0x1234, 0x0002, 0x33, 9, 0x80))                                   # ○ 別の Client への応答（数えない）→ 上は ★ 応答なし
su(19.600, 'B', 'A', someip(0x1234, 0x0002, 0x22, 10, 0x00), 30502, 30501)                   # ○ 待ちの途中でログが終わる

# --- 4. SOME/IP-SD
def sd(t, src, ents):
    e = b''.join(ents)
    su(t, src, 'MC', someip(0xFFFF, 0x8100, 0, int(t * 10) + 1, 0x02, bytes([0xC0, 0, 0, 0]) + be32(len(e)) + e + be32(0)), 30490, 30490)
def offer(svc, ins, ttl): return bytes([1, 0, 0, 0]) + be16(svc) + be16(ins) + bytes([1]) + struct.pack('>I', ttl)[1:] + be32(0)
def sub(ty, svc, ins, ttl, eg): return bytes([ty, 0, 0, 0]) + be16(svc) + be16(ins) + bytes([1]) + struct.pack('>I', ttl)[1:] + bytes([0, 0]) + be16(eg)
for k in range(5): sd(0.05 + k, 'A', [offer(0x1234, 1, 3)])                                  # ★ 4.05 秒の Offer のあと更新なし → 7.05 秒に TTL 切れ
for k in range(18): sd(0.06 + k, 'A', [offer(0x2000, 1, 3)])                                 # ○ TTL の間に更新し続ける（最後の 17.06 + 3 > 20）
sd(0.07, 'A', [offer(0x2100, 1, 0xFFFFFF)])                                                  # ○ TTL 無期限
sd(0.08, 'A', [offer(0x3000, 1, 3)]); sd(1.08, 'A', [offer(0x3000, 1, 0)])                   # ★ StopOfferService（情報）
sd(0.50, 'B', [sub(6, 0x1234, 1, 3, 1)]); sd(0.51, 'A', [sub(7, 0x1234, 1, 3, 1)])          # ○ Subscribe → Ack
sd(0.60, 'B', [sub(6, 0x1234, 1, 3, 2)]); sd(0.61, 'A', [sub(7, 0x1234, 1, 0, 2)])          # ★ SubscribeEventgroupNack

# --- 7・8. DoIP（TCP 13400）: テスター 0x0E80 → ゲートウェイ 0x1001、その先の ECU 0x1002
def dm(ty, body): return bytes([2, 0xFD]) + be16(ty) + be32(len(body)) + body
SA, GW, E2 = 0x0E80, 0x1001, 0x1002
st = {'T': 1000, 'D': 5000}
def seg(t, src, pl, fl=0x18):
    dst = 'D' if src == 'T' else 'T'
    sp, dp = (50000, 13400) if src == 'T' else (13400, 50000)
    add(t, src, dst, ip4(src, dst, 6, tcph(sp, dp, st[src], st[dst], fl, pl)))
    st[src] += len(pl) + (1 if fl & 2 else 0)
def rq(t, ta, u): seg(t, 'T', dm(0x8001, be16(SA) + be16(ta) + bytes(u)))
def rs(t, sa, u): seg(t, 'D', dm(0x8001, be16(sa) + be16(SA) + bytes(u)))
add(3.000, 'T', 'D', ip4('T', 'D', 6, tcph(50000, 13400, st['T'], 0, 0x02))); st['T'] += 1
add(3.0003, 'D', 'T', ip4('D', 'T', 6, tcph(13400, 50000, st['D'], st['T'], 0x12))); st['D'] += 1
seg(3.010, 'T', dm(0x0005, be16(0x0E81) + b'\x00' + b'\0' * 4))
seg(3.011, 'D', dm(0x0006, be16(0x0E81) + be16(GW) + b'\x02' + b'\0' * 4))                 # ★ Routing Activation 拒否（SA differs）
seg(3.020, 'T', dm(0x0005, be16(SA) + b'\x00' + b'\0' * 4))
seg(3.021, 'D', dm(0x0006, be16(SA) + be16(GW) + b'\x11' + b'\0' * 4))                      # ○ 0x11 確認が必要
seg(3.030, 'T', dm(0x0005, be16(SA) + b'\x00' + b'\0' * 4))
seg(3.031, 'D', dm(0x0006, be16(SA) + be16(GW) + b'\x10' + b'\0' * 4))                      # ○ 成功
rq(3.100, GW, [0x22, 0xF1, 0x90]); rs(3.110, GW, [0x62, 0xF1, 0x90, 0x41, 0x42])             # ○ 正常
rq(3.200, GW, [0x10, 0x03])                                                                  # ★ 応答なし（5 秒）
rq(3.300, GW, [0x31, 0x01, 0xFF, 0x00]); rs(3.310, GW, [0x7F, 0x31, 0x78])                   # ★ 78 のあと最終応答なし
rq(3.400, GW, [0x2E, 0xF1, 0x90, 0x00]); rs(3.410, GW, [0x7F, 0x2E, 0x22])                   # ★ 否定応答 NRC 22
rq(3.500, GW, [0x3E, 0x80])                                                                  # ○ 応答不要
rq(3.600, 0x2002, [0x10, 0x01]); seg(3.601, 'D', dm(0x8003, be16(GW) + be16(SA) + b'\x06' + b'\x10\x01'))  # ★ DiagnosticMessageNACK（応答なしにはしない）
rq(3.700, 0xE400, [0x10, 0x01]); rs(3.710, GW, [0x50, 0x01, 0, 0x32, 1, 0xF4]); rs(3.720, E2, [0x7F, 0x10, 0x78])  # ★ 機能アドレス: 1002 だけ最終応答なし
rq(3.800, GW, [0x19, 0x02, 0xFF]); rs(3.810, GW, [0x7F, 0x19, 0x78])                        # ○ 78 → 4.9 秒に最終応答
seg(3.900, 'T', b'\x02\xFD\x99\x99' + be32(0))                                               # 知らない種類 → ヘッダーの NACK
seg(3.901, 'D', dm(0x0000, b'\x01'))                                                         # ★ GenericHeaderNACK（unknown payload type）
rs(4.900, GW, [0x59, 0x02, 0xFF])                                                           # （TCP のシーケンス番号が時刻の順になるよう、作る順も時刻の順にする）
seg(18.000, 'T', dm(0x0007, b''))                                                            # ○ Alive Check（ログの長さのため）

# --- 10. TCP の再送・欠け（SOME/IP over TCP、30601 → 30602）
tq = [7000]
def tseg(t, pl, back=0, skip=0):
    tq[0] += skip
    add(t, 'A', 'B', ip4('A', 'B', 6, tcph(30601, 30602, tq[0] - back, 1, 0x18, pl)))
    if not back: tq[0] += len(pl)
m = [someip(0x1234, 0x8002, 0, 50 + k, 0x02, be16(k)) for k in range(4)]
tseg(5.000, m[0]); tseg(5.010, m[1])
tseg(5.020, m[1], back=len(m[1]))                                                            # ★ 再送
tseg(5.030, m[2][:10]); tseg(5.040, m[3], skip=len(m[2]) - 10)                               # ★ 欠け（m[2] の残りが届かない）→ ★ TCP の組み立ての欠け
tseg(5.050, someip(0x1234, 0x8002, 0, 60, 0x02, be16(9)))                                    # ○ 欠けのあとは読み直す

# --- 11. 組み立ての欠け
pl = bytes(range(48))
for off, more in [(0, 1), (16, 1), (32, 0)]: su(6.000 + off / 16000, 'A', 'B', tpseg(0x8005, 70, off, more, pl[off:off + 16]))  # ○ そろう
for off, more in [(0, 1), (32, 0)]: su(6.100 + off / 16000, 'A', 'B', tpseg(0x8005, 71, off, more, pl[off:off + 16]))           # ★ 真ん中がない
d = udp(30501, 30502, someip(0x1234, 0x8006, 0, 80, 0x02, bytes(1000)))
add(6.200, 'A', 'B', ip4('A', 'B', 17, d[:600], ident=900, off=0, mf=True))
add(6.201, 'A', 'B', ip4('A', 'B', 17, d[600:], ident=900, off=600))                         # ○ そろう
add(6.300, 'A', 'B', ip4('A', 'B', 17, d[:600], ident=901, off=0, mf=True))                  # ★ 後ろがない（そのあとも A→B は続く）
add(19.900, 'C', 'A', ip4('C', 'A', 17, d[:600], ident=902, off=0, mf=True))                 # ○ 後ろがないが、ログの終わり（C→A はこれだけ）

FR.sort(key=lambda r: r[0])
# ---------- ASC ----------
L = ['date Wed Dec 30 10:00:00.000 am 2026', 'base hex  timestamps absolute', 'internal events logged', 'Begin Triggerblock Wed Dec 30 10:00:00.000 am 2026', '   0.000000 Start of measurement']
for t, d, f in FR: L.append('%11.6f ETH 1 %s %d:%s' % (t, 'Tx' if d else 'Rx', len(f), f.hex().upper()))
L.append('  20.000000 1  100             Rx   d 1 00')
L.append('End TriggerBlock')
open(os.path.join(OUT, 'eth_anomaly.asc'), 'w').write('\n'.join(L) + '\n')
# ---------- BLF（ETHERNET_FRAME_EX を zlib のコンテナに入れる） ----------
def obj(ot, body, ts, pad=True):
    os_ = 32 + len(body)
    o = b'LOBJ' + struct.pack('<HHII', 32, 1, os_, ot) + struct.pack('<IHHQ', 2, 0, 0, int(round(ts * 1e9))) + body
    return o + (b'\0' * (os_ % 4) if pad else b'')
def blf_ex(t, d, f): return obj(120, struct.pack('<HHHHQIHHII', 32, 0, 1, 1, 0, 0, d, len(f), 0, 0) + f, t, pad=False)
ev = [blf_ex(t, d, f) for t, d, f in FR] + [obj(1, struct.pack('<HBBI', 1, 0, 1, 0x100) + b'\0' * 8, 20.0)]
blob = b''.join(ev)
h = b'LOGG' + struct.pack('<I', 144) + b'\0' * 24 + struct.pack('<I', len(ev)) + b'\0' * 4
h += struct.pack('<8H', 2026, 12, 3, 30, 10, 0, 0, 0) + struct.pack('<8H', 2026, 12, 3, 30, 10, 0, 20, 0)
h += b'\0' * (144 - len(h))
cs = b''; p = 0
while p < len(blob):
    c = zlib.compress(blob[p:p + 2000]); os_ = 32 + len(c)
    cs += b'LOBJ' + struct.pack('<HHII', 16, 1, os_, 10) + struct.pack('<HHII', 2, 0, len(blob[p:p + 2000]), 0) + b'\0' * 4 + c + b'\0' * (os_ % 4); p += 2000
open(os.path.join(OUT, 'eth_anomaly.blf'), 'wb').write(h + cs)
print('eth frames', len(FR))
