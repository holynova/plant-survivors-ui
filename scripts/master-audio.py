"""Master the local ChatGPT Sound recordings. Requires numpy, scipy, soundfile and ffmpeg."""
from pathlib import Path
import argparse
import re
import subprocess
import numpy as np
from scipy import signal
import soundfile as sf

parser = argparse.ArgumentParser()
parser.add_argument('recordings', type=Path, help='Directory containing the 11 original WAVs')
parser.add_argument('output', type=Path, help='New directory for production files')
parser.add_argument('--masters', type=Path, help='Also save uncompressed stereo music here')
args = parser.parse_args()
args.output.mkdir(exist_ok=True, parents=True)
if args.masters:
    args.masters.mkdir(exist_ok=True, parents=True)

SR = 48000
def read(name):
    x, sr = sf.read(args.recordings / (name + '.wav'), always_2d=True)
    assert sr == SR
    return x

def edges(x, attack, release):
    x[:attack] *= np.linspace(0, 1, attack)
    x[-release:] *= np.linspace(1, 0, release)
    return x

def master_music(name, seconds):
    x = read(name)
    assert len(x) == seconds * SR
    # The takes already have exact bar lengths. Keep the first beat in place.
    for channel in x.T:
        edges(channel, 96, 288)
    measurement = subprocess.run(
        ['ffmpeg', '-hide_banner', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-',
         '-af', 'ebur128=peak=true', '-f', 'null', '-'],
        input=x.astype('<f4').tobytes(), stderr=subprocess.PIPE, check=True)
    lufs = float(re.findall(r'I:\s*(-?[\d.]+) LUFS', measurement.stderr.decode())[-1])
    x *= min(10 ** ((-18 - lufs) / 20), .85 / np.max(np.abs(x)))
    if args.masters:
        sf.write(args.masters / (name + '.wav'), x, SR, subtype='PCM_24')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2',
                    '-i', '-', '-c:a', 'libmp3lame', '-b:a', '112k', '-ar', '44100',
                    str(args.output / (name + '-loop.mp3'))],
                   input=x.astype('<f4').tobytes(), check=True)

for scene, duration in dict(camp=40, garden=48, pool=48, roof=45, elite=30, boss=40).items():
    master_music(scene, duration)

# Manual cuts in seconds, taken from the actual transients rather than the prompt grid.
clips = {}
def cut(reel, **times):
    x = read(reel).mean(axis=1)
    for name, (start, end) in times.items():
        clip = x[round(start*SR):round(end*SR)].copy()
        first = np.flatnonzero(abs(clip) > np.max(abs(clip))*.05)[0]
        clip = clip[max(0, first-120):]
        clips[name] = clip / np.max(abs(clip))

cut('shots', bubble=(0,.48), icicle=(2,2.36), seed=(5.98,6.15), wood=(7.97,8.46),
    spark=(11.98,12.25), zap=(13.98,14.38), pin=(18,18.15), cork=(19.97,20.14), snap=(21.98,22.28))
cut('impact', splat=(0,.36), tap=(1.97,2.19), knock=(3.98,4.32), ow=(4.33,5.08), crunch=(7.98,8.53),
    stomp=(9.97,10.46), pop=(11.97,12.24), crack=(13.97,14.39), squish=(15.96,16.37),
    growl=(18,19.49), roll=(21.98,22.98), roar=(23.98,25.6))
cut('reward', click=(0,.18), sun=(1.96,2.12), glitter=(6,6.92), magic=(9.99,11.65),
    horns=(11.99,13.62), latch=(15.98,16.25), tick=(17.96,18.12), bottle=(18.8,19.57),
    button=(23.98,24.13), sparkle=(25.98,27.42))
cut('powers', spin=(0,.73), rush=(3,3.56), fire=(5.99,6.46), blast=(6.20,7.57),
    hiss=(11.98,12.27), glass=(12.26,13.61), paper=(17.99,18.44), clang=(20.98,21.66),
    spring=(23.99,24.75), cards=(27,27.62))
cut('bells', mallet=(0,1.4), coins=(3,3.54), ding=(3.56,4.77), sad=(6,7.93),
    rise=(9,10.37), low=(12,13.28), harp=(14.94,17.3), tumble=(17.99,20.53), win=(20.8,23.43))

def layer(name, rate=1, gain=1, delay=0, length=None):
    x = clips[name]
    x = signal.resample_poly(x, 100, round(100*rate))
    if length:
        x = x[:round(SR*length)]
    edges(x, 42, min(len(x)//3, 2200 if length else 1200))
    return np.pad(x*gain, (round(SR*delay), 0))

# Tame the most fatiguing transients after matching levels. Never compensate
# for the high-frequency cut with make-up gain or brighten the remaining tail.
soft = {'laser', 'chain', 'magnet', 'cherry', 'treasure', 'coin', 'steam',
        'ice', 'gem', 'enemyShot', 'iceberg', 'arc', 'swipe', 'evolution', 'shatter',
        'armor', 'pulse', 'boomerang', 'return', 'starfruit', 'snapdragon', 'jalapeno'}

def fx(name, *parts):
    x = np.zeros(max(map(len, parts)))
    for part in parts:
        x[:len(part)] += part
    x = signal.sosfilt(signal.butter(2, 65, 'highpass', fs=SR, output='sos'), x)
    x = signal.resample_poly(x, 1, 2)
    # Match the loudest 50 ms, retaining headroom for simultaneous combat cues.
    levels = np.pad(x*x, (0, 1200-len(x)%1200)).reshape(-1, 1200).mean(axis=1)
    x *= min(.78 / np.max(abs(x)), .19 / np.sqrt(max(levels)))
    if name in soft:
        x = signal.sosfilt(signal.butter(2, 3200, fs=SR//2, output='sos'), x) * .76
    sf.write(args.output / (name + '.wav'), edges(x, 15, 110), SR//2, subtype='PCM_16')

L = layer
# Launch sounds for all active weapons, followed by travel and contact.
fx('pea', L('seed',1.08), L('sun',.82,.44))
fx('ice', L('icicle',.89,.72), L('seed',1.03,.76))
fx('boomerang', L('spin',1.73,.74,0,.35), L('rush',1.25,.61))
fx('mushroom', L('hiss',.89,.48), L('bubble',1.4,.65))
fx('cabbage', L('wood',1.52), L('spring',1.48,.34,.02,.18))
fx('kernel', L('cork',1.35), L('pin',1.19,.64,.059))
fx('melon', L('wood',.85), L('bubble',.74,.37,.04,.29))
fx('cherry', L('button',.89), L('paper',1.24,.33,.046))
fx('jalapeno', L('fire',1.03), L('hiss',.55,.35,0,.23))
fx('potato', L('button',.78), L('tick',.91,.75,.089))
fx('chomper', L('rush',1.85,.42), L('cork',.7))
fx('squash', L('spring',1.22))
fx('starfruit', L('glitter',1.24,.5,0,.3), L('sun',1.16,.86), L('seed',1.21,.52))
fx('cactus', L('pin',1.54), L('rush',2.58,.36))
fx('magnet', L('wood',1.08,.64), L('zap',.54,.54), L('clang',.51,.22,.021,.39))
fx('bonk', L('rush',2.1,.55), L('tap',.98,1,.036))
fx('snapdragon', L('hiss',.55,.27,0,.26), L('fire',1.29), L('pop',.82,.69))
fx('lightning', L('spark',1.18), L('paper',1.71,.45))
fx('laser', L('zap',.57,.76), L('bubble',1.45,.43,0,.19))
fx('bamboo', L('pin',1), L('pin',1.13,.86,.05), L('pin',1.29,.75,.1), L('rush',2.6,.3))
fx('coconut', L('wood',.74), L('stomp',.8,.85,.02), L('pop',.74,.5))
fx('iceberg', L('icicle',.69), L('sparkle',.95,.34,0,.78), L('stomp',1.36,.36))
fx('cabbagevolt', L('wood',1.31), L('spark',.92,.72,.049))
fx('return', L('spin',2,.68,0,.26), L('rush',1.43,.54,0,.26))
fx('bite', L('snap',.83), L('squish',1.31,.52))
fx('arc', L('spark',1.12,.75), L('paper',1.31,.25,0,.21))
fx('pulse', L('stomp',1.35,.53), L('spark',.86,.83), L('icicle',.76,.35,.085,.28))
fx('burst', L('blast',1.31,1,0,.73), L('tap',.67,.68))
fx('splash', L('splat',.96), L('crunch',1.34,.39))
fx('smash', L('stomp',.8), L('crack',.84,.73))
fx('shatter', L('glass',.83,.6,0,.57), L('icicle',.78,.55), L('crack',.93,.5))
fx('steam', L('hiss',.58,.46), L('pop',.81), L('fire',1.15,.9))
fx('chain', L('spark',.83,.82), L('zap',.49,.37,.035,.34), L('paper',1.2,.2))
fx('hit', L('pop',1.23), L('splat',1.61,.34,0,.14))
fx('armor', L('knock',1.27,.87), L('clang',.83,.45,0,.18), L('tap',1.01,.51))
fx('death', L('crunch',1.5), L('cork',.67,.64))
fx('step', L('crunch',1.45,1,0,.115))
# Threats and the player's damage confirmation.
fx('hurt', L('knock',1.35), L('ow',1.33,.98,.035), L('stomp',1.1,.95))
fx('slam', L('stomp',.91), L('blast',1.54,.72,0,.61))
fx('swipe', L('rush',1.08,.7), L('crack',1.2,.65,.052))
fx('windup', L('knock',1.41), L('low',1.32,.65,.018,.32), L('wood',1.37,.7,.155,.24))
fx('chargeWarning', L('low',1.65,1,0,.15), L('low',2.05,1,.16,.24), L('roll',2.45,.34))
fx('enemyShot', L('squish',.91), L('spring',.63,.65,.01,.34))
fx('summon', L('roll',1.02), L('tumble',1.37,.52,0,.75))
fx('rage', L('cards',1.13), L('low',.85,.7,.025,.55))
fx('elite', L('low',1.21), L('stomp',1.17,.92))
fx('boss', L('roar'), L('stomp',.8), L('crunch',.72,.42,.055))
# UI, feedback and short musical stingers.
fx('click', L('click',1.27))
fx('shuffle', L('cards',1.38), L('tick',1.38,.55))
fx('pickup', L('sun',1.03), L('icicle',1.42,.26))
fx('coin', L('coins',.89,.46,0,.175), L('icicle',.78,.77), L('sun',1.37,.55))
fx('gem', L('glitter',.87,.42), L('icicle',.84,.51), L('harp',1.09,.67,0,.4))
fx('treasure', L('latch',.8), L('coins',.94,.28,.034), L('mallet',.93,.72,.095,.58))
fx('heal', L('harp',1.32,1,0,1.08), L('bottle',1.74,.45))
fx('upgrade', L('button'), L('mallet',1.38,.6,.024,.23))
fx('level', L('mallet',1.1))
fx('evolution', L('magic',.94,.72), L('horns',.96,.62,.34))
fx('victory', L('win'))
fx('defeat', L('sad'), L('tumble',1.23,.34,.055))
