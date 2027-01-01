#!/usr/bin/env python3
"""MDF3 (.dat) / MDF4 (.mf4) のテストデータを作る（実車のデータは使わず、すべて合成）。

    pip install asammdf numpy
    python3 tests/gen/mdf_fixtures.py          # tests/fixtures/ に書く

作るファイル（指示書 16.2）
  sample_mdf3.dat              MDF 3.30。12 信号、ラスター 5/10/100/1000 ms、ECU 別のグループ、線形・値→文字の変換
  sample_mdf4.mf4              MDF 4.10。同じ内容（非圧縮）＋イベント（EV ブロック）
  sample_mdf4_compressed.mf4   MDF 4.10。同じ内容を転置 Deflate で圧縮
  sample_mdf4_deflate.mf4      MDF 4.10。同じ内容を Deflate で圧縮
  sample_multiraster.mf4       MDF 4.11。5 ms〜1000 ms と不等間隔（イベント）の信号、時間以外のマスター（角度）
  sample_duplicate_names.mf4   MDF 4.10。同じ名前の信号が ECU・ラスター違いで複数
  sample_enum.dat              MDF 3.30。値→文字・範囲→文字・値→値（補間あり/なし）・有理式・式・多項式
  sample_invalid_data.mf4      MDF 4.10。無効ビット（invalidation bits）のある信号
  sample_corrupted.dat         sample_mdf3.dat のリンクやブロックを壊したもの（一部の信号は読める）
  not_mdf.dat                  MDF ではない .dat（文字のファイル）
  sample_lists.mf4             データを 8 KB ずつに分けたもの（HL → DL → 転置 Deflate の DZ が多数）
  sample_dl.mf4                同じく非圧縮（DL → DT が多数）
  versions/v300.dat … v330.dat, v400.mf4 … v420.mf4   各バージョンの小さなファイル（3 信号）

同じ信号は毎回同じ値になる（乱数の種を固定）。参照値は tests/gen/mdf_reference.py で作る。
"""
import os
import numpy as np
from asammdf import MDF, Signal, Source, set_global_option, get_global_option
from asammdf.blocks import v4_constants as v4c
from asammdf.blocks.v4_blocks import EventBlock

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'fixtures')
DUR = 20.0
rng = np.random.default_rng(20270101)


def tb(step, dur=DUR):
    n = int(round(dur / step))
    return np.arange(n) * step


def src(name, path=None):
    # MDF3 では name が CE の説明、path が ECU の識別子になる。どちらも ECU の名前にしておく
    path = path or name
    return Source(name=name, path=path, comment=f'{name} ECU', source_type=v4c.SOURCE_ECU, bus_type=v4c.BUS_TYPE_NONE)


ONOFF = {'val_0': 0, 'text_0': 'OFF', 'val_1': 1, 'text_1': 'ON', 'default_addr': 'Unknown'}
GEAR = {'val_0': 0, 'text_0': 'P', 'val_1': 1, 'text_1': 'R', 'val_2': 2, 'text_2': 'N', 'val_3': 3, 'text_3': 'D', 'default_addr': 'Invalid'}


def lin(a, b=0.0):
    return {'a': a, 'b': b}


def vehicle():
    """指示書 16.1 の 12 信号。(ECU, ラスター名, [Signal]) のリスト"""
    t5, t10, t100, t1000 = tb(0.005), tb(0.01), tb(0.1), tb(1.0)
    # 車速: 0→100 km/h（0〜8 s）、巡航、8 km/h まで減速
    def speed(t):
        return np.where(t < 8, 100 * (t / 8) ** 1.2, np.where(t < 13, 100.0, np.maximum(8.0, 100 - (t - 13) * 13)))
    v = speed(t10)
    eng = 800 + v * 28 + 60 * np.sin(t10 * 2.1)
    acc = np.clip(np.where(t10 < 8, 70.0, np.where(t10 < 13, 22.0, 0.0)) + 3 * np.sin(t10 * 5), 0, 100)
    brake = ((t10 >= 13.2) & (t10 < 19.5)).astype(np.uint8)
    req = np.where(t5 < 8, 180.0, np.where(t5 < 13, 40.0, -90.0)) + 15 * np.sin(t5 * 3)
    act = np.zeros_like(req)
    for i in range(1, len(req)):  # 一次遅れ（応答遅れ）
        act[i] = act[i - 1] + (req[i - 1] - act[i - 1]) * 0.02
    cur = np.interp(t10, t5, act) * 0.9 + rng.normal(0, 1.5, len(t10))
    volt = 380.0 - np.interp(t100, t10, cur) * 0.08 + rng.normal(0, 0.15, len(t100))
    soc = 80.0 - t1000 * 0.25
    temp = 35.0 + t100 * 1.4
    gear = np.select([t100 < 0.5, t100 < 1.0, t100 < 1.5], [0, 1, 2], 3).astype(np.uint8)
    gear[t100 >= 19.5] = 0
    ign = (t100 >= 0.2).astype(np.uint8)

    def raw(x, a, b=0.0, dt=np.uint16):
        return np.round((x - b) / a).astype(dt)

    return [
        ('ECM', '10ms', [
            Signal(raw(v, 0.01), t10, 'km/h', 'VehicleSpeed', lin(0.01), 'Vehicle speed'),
            Signal(raw(eng, 0.25), t10, 'rpm', 'EngineSpeed', lin(0.25), 'Engine speed'),
            Signal(raw(acc, 0.4, 0, np.uint8), t10, '%', 'Accelerator', lin(0.4), 'Accelerator pedal position'),
        ]),
        ('MCU', '5ms', [
            Signal(raw(req, 0.1, 0, np.int16), t5, 'Nm', 'MotorTorqueReq', lin(0.1), 'Motor torque request'),
            Signal(raw(act, 0.1, 0, np.int16), t5, 'Nm', 'MotorTorqueAct', lin(0.1), 'Motor torque actual'),
        ]),
        ('BMS', '10ms', [Signal(raw(cur, 0.1, 0, np.int16), t10, 'A', 'BatteryCurrent', lin(0.1), 'Battery current (+ discharge)')]),
        ('BMS', '100ms', [Signal(volt.astype(np.float32), t100, 'V', 'BatteryVoltage', None, 'Battery voltage')]),
        ('BMS', '1000ms', [Signal(raw(soc, 0.5, 0, np.uint8), t1000, '%', 'SOC', lin(0.5), 'State of charge')]),
        ('MCU', '100ms', [Signal(raw(temp, 1, -40, np.uint8), t100, '°C', 'MotorTemperature', lin(1, -40), 'Motor temperature')]),
        ('CAN', '10ms', [Signal(brake, t10, '', 'Brake', dict(ONOFF), 'Brake switch', bit_count=1)]),
        ('VCU', '100ms', [
            Signal(gear, t100, '', 'Gear', dict(GEAR), 'Gear position'),
            Signal(ign, t100, '', 'Ignition', dict(ONOFF), 'Ignition switch', bit_count=1),
        ]),
    ]


def build(version, groups, comment_prefix=''):
    m = MDF(version=version)
    for ecu, raster, sigs in groups:
        for s in sigs:
            s.source = src(ecu)
        m.append(sigs, acq_name=f'{ecu} {raster}', acq_source=src(ecu), comment=f'{comment_prefix}{ecu} {raster}')
    return m


def save(m, name, compression=0):
    p = os.path.join(OUT, name)
    q = str(m.save(p, overwrite=True, compression=compression))  # asammdf は拡張子を変えることがある（.dat → .mdf）
    if q != p:
        os.replace(q, p)
    print(f'{name:32s} {os.path.getsize(p):>9,d} bytes')
    return p


def main():
    os.makedirs(os.path.join(OUT, 'versions'), exist_ok=True)
    save(build('3.30', vehicle()), 'sample_mdf3.dat')

    m4 = build('4.10', vehicle())
    for name, t, cmt in [('IG ON', 0.2, 'Ignition switched on'), ('Brake ON', 13.2, 'Driver brakes'), ('Stop', 19.5, '')]:
        ev = EventBlock(event_type=v4c.EVENT_TYPE_MARKER, sync_type=v4c.EVENT_SYNC_TYPE_S, sync_base=int(round(t * 1e6)),
                        sync_factor=1e-6, range_type=v4c.EVENT_RANGE_TYPE_POINT, cause=v4c.EVENT_CAUSE_USER)
        ev.name, ev.comment = name, cmt  # 名前と説明は属性で渡す（引数の name= は使われない）
        m4.events.append(ev)
    save(m4, 'sample_mdf4.mf4')

    # 圧縮: 転置 Deflate（INCA の既定）と Deflate
    save(build('4.10', vehicle()), 'sample_mdf4_compressed.mf4', compression=2)
    save(build('4.10', vehicle()), 'sample_mdf4_deflate.mf4', compression=1)

    # ラスター違い＋イベント（不等間隔）＋角度マスター
    mr = MDF(version='4.11')
    for ecu, step, nm, unit, f in [('MCU', 0.005, 'MotorTorque', 'Nm', lambda t: 120 * np.sin(t)), ('ECM', 0.01, 'EngSpeed', 'rpm', lambda t: 1500 + 500 * np.sin(t / 3)),
                                   ('BMS', 0.1, 'BattVoltage', 'V', lambda t: 380 - t), ('ECM', 1.0, 'CoolantTemp', '°C', lambda t: 60 + t)]:
        t = tb(step)
        mr.append([Signal(f(t).astype(np.float64), t, unit, nm, None, f'{nm} at {int(step*1000)} ms', source=src(ecu))], acq_name=f'{ecu} {int(step*1000)}ms', acq_source=src(ecu))
    te = np.sort(rng.uniform(0.3, DUR - 0.3, 37)); te[5] = te[4]  # 同じ時刻のサンプルも 1 つ
    mr.append([Signal((np.arange(37) % 2).astype(np.uint8), te, '', 'BrakeStatus', dict(ONOFF), 'Brake status (event)', source=src('CAN', 'CAN'), bit_count=1)],
              acq_name='CAN Event', acq_source=src('CAN', 'CAN'))
    ang = np.arange(0, 720, 6.0)
    mr.append([Signal(np.cos(np.radians(ang)) * 50, ang, 'bar', 'CylPressure', None, 'Pressure over crank angle', master_metadata=('CrankAngle', v4c.SYNC_TYPE_ANGLE), source=src('ECM'))],
              acq_name='ECM Angle', acq_source=src('ECM'))
    save(mr, 'sample_multiraster.mf4')

    # 同名信号（ECU・ラスター違い）
    md = MDF(version='4.10')
    for ecu, step, off in [('ECM', 0.01, 80.0), ('BMS', 0.1, 30.0), ('MCU', 0.01, 55.0)]:
        t = tb(step)
        md.append([Signal(off + np.sin(t) * 2, t, '°C', 'Temperature', None, f'{ecu} temperature', source=src(ecu)),
                   Signal(np.full(len(t), 1, np.uint8), t, '', 'Status', dict(ONOFF), f'{ecu} status', source=src(ecu))],
                  acq_name=f'{ecu} {int(step*1000)}ms', acq_source=src(ecu))
    save(md, 'sample_duplicate_names.mf4')

    # 変換いろいろ（MDF3）
    me = MDF(version='3.30')
    t = tb(0.1)
    rawv = (np.arange(len(t)) % 8).astype(np.uint8)
    me.append([
        Signal(rawv, t, '', 'GearEnum', dict(GEAR), 'value to text'),
        Signal((np.arange(len(t)) % 100).astype(np.uint8), t, '', 'TempRange',
               {'lower_0': 0, 'upper_0': 29, 'text_0': 'Cold', 'lower_1': 30, 'upper_1': 69, 'text_1': 'Normal', 'lower_2': 70, 'upper_2': 89, 'text_2': 'Hot', 'default_addr': 'Overheat'}, 'range to text'),
        Signal((np.arange(len(t)) % 50).astype(np.uint16), t, 'Nm', 'TabInterp', {'raw_0': 0, 'phys_0': 0.0, 'raw_1': 20, 'phys_1': 100.0, 'raw_2': 49, 'phys_2': 130.0, 'interpolation': True}, 'table with interpolation'),
        Signal((np.arange(len(t)) % 4).astype(np.uint8), t, 'bar', 'TabNoInterp', {'raw_0': 0, 'phys_0': 1.5, 'raw_1': 1, 'phys_1': 2.5, 'raw_2': 2, 'phys_2': 4.0, 'raw_3': 3, 'phys_3': 8.0}, 'table without interpolation'),
        Signal((np.arange(len(t)) % 200 + 1).astype(np.uint16), t, 'kPa', 'Rational', {'P1': 0, 'P2': 2, 'P3': 5, 'P4': 0, 'P5': 1, 'P6': 10}, 'rational (2x+5)/(x+10)'),
        Signal((np.arange(len(t)) % 60).astype(np.uint16), t, 'V', 'Formula', {'formula': '(X*0.5+3)/2-sin(X/10)'}, 'formula'),
    ], acq_name='Conversions 100ms', comment='conversions')
    save(me, 'sample_enum.dat')

    # 無効データ（MDF4 の invalidation bits）
    mi = MDF(version='4.10')
    t = tb(0.01)
    inv = np.zeros(len(t), bool); inv[300:450] = True; inv[1200:1210] = True
    x = np.sin(t) * 100
    mi.append([Signal(x, t, 'Nm', 'TorqueWithGaps', None, 'invalid between 3.0-4.5 s and 12.0-12.1 s', invalidation_bits=inv, source=src('MCU')),
               Signal(np.cos(t), t, '', 'AlwaysValid', None, 'no invalid samples', source=src('MCU'))], acq_name='MCU 10ms', acq_source=src('MCU'))
    save(mi, 'sample_invalid_data.mf4')

    # 日本語の信号名・説明・ECU 名（検索と表示の確認用）
    mj = MDF(version='4.10')
    t = tb(0.1)
    mj.append([Signal(60 + np.sin(t) * 5, t, '℃', 'モーター温度', None, 'インバータの冷却水の温度', source=src('インバータ')),
               Signal((np.arange(len(t)) % 4).astype(np.uint8), t, '', '走行モード',
                      {'val_0': 0, 'text_0': '停止', 'val_1': 1, 'text_1': 'エコ', 'val_2': 2, 'text_2': '通常', 'val_3': 3, 'text_3': 'スポーツ', 'default_addr': '不明'},
                      '運転者が選んだモード', source=src('インバータ')),
               Signal(np.linspace(0, 120, len(t)), t, 'km/h', 'VehicleSpeed', None, '車速', source=src('インバータ'))],
              acq_name='インバータ 100ms', acq_source=src('インバータ'))
    save(mj, 'sample_japanese.mf4')

    # 壊れたファイル（asammdf の MDF3 はメタデータが後ろにあるので、切るのではなくリンクを壊す）
    #   DG 1: 読める / DG 2: データのリンクがファイルの外 / DG 3: CG ブロックの頭が壊れている /
    #   DG 4: 次の DG へのリンクがファイルの外（DG 5 以降は見えない）/ 最後: 末尾の 7 バイトを切る
    with open(os.path.join(OUT, 'sample_mdf3.dat'), 'rb') as f:
        b3 = bytearray(f.read())
    rd = lambda o: int.from_bytes(b3[o:o + 4], 'little')
    dgs = [rd(64 + 4)]
    while len(dgs) < 4:
        dgs.append(rd(dgs[-1] + 4))
    b3[dgs[1] + 16:dgs[1] + 20] = (0x7FFFFF00).to_bytes(4, 'little')
    cg3 = rd(dgs[2] + 8)
    b3[cg3:cg3 + 2] = b'XX'
    b3[dgs[3] + 4:dgs[3] + 8] = (0x7FFFFF00).to_bytes(4, 'little')
    with open(os.path.join(OUT, 'sample_corrupted.dat'), 'wb') as f:
        f.write(b3[:-7])
    print(f'{"sample_corrupted.dat":32s} {len(b3) - 7:>9,d} bytes')
    with open(os.path.join(OUT, 'not_mdf.dat'), 'w', encoding='utf-8') as f:
        f.write('this is a text file with a .dat extension\n1,2,3\n')

    # データの分割（HL・DL）: 書き出す塊を小さくして、ブロックのリストにする
    old = get_global_option('write_fragment_size')
    set_global_option('write_fragment_size', 8192)
    try:
        save(build('4.10', vehicle()[:4]), 'sample_lists.mf4', compression=2)
        save(build('4.10', vehicle()[:4]), 'sample_dl.mf4')
    finally:
        set_global_option('write_fragment_size', old)

    # バージョンごとの小さなファイル
    for ver in ['3.00', '3.10', '3.20', '3.30', '4.00', '4.10', '4.11', '4.20']:
        t = tb(0.01, 5.0); t2 = tb(0.1, 5.0)
        mv = MDF(version=ver)
        mv.append([Signal(np.round(t * 2000).astype(np.uint16), t, 'km/h', 'VehicleSpeed', lin(0.01), 'speed', source=src('ECM')),
                   Signal((np.sin(t) * 1000).astype(np.int16), t, 'Nm', 'Torque', lin(0.1), 'torque', source=src('ECM'))], acq_name='ECM 10ms', acq_source=src('ECM'))
        mv.append([Signal((t2 * 10 % 4).astype(np.uint8), t2, '', 'Gear', dict(GEAR), 'gear', source=src('VCU'))], acq_name='VCU 100ms', acq_source=src('VCU'))
        ext = 'dat' if ver.startswith('3') else 'mf4'
        save(mv, f'versions/v{ver.replace(".", "")}.{ext}')


if __name__ == '__main__':
    main()
