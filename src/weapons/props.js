// Every model that is not a weapon, by name. The match, the hands, the soldiers and the loadout page all get theirs here, so what
// the loadout shows is what the match has. Weapons come from weaponModel() in the same way.
import { crateMesh, droneMesh, sentryMesh } from './gadgets.js';
import { caseMesh, flareMesh, jammerMesh, phoneMesh, plateMesh, pointerMesh, pouchMesh, remoteMesh, torchMesh, vestMesh } from './devices.js';
import { glowMat } from './materials.js';
import { bombMesh, tagMesh } from './objects.js';
import { ammoMesh, grenadeMesh, rocketMesh, shellMesh, strikeMesh } from './projectiles.js';
import { driveMesh, jamMesh, slamMesh, uavMesh } from './streaks.js';
import { daggerMesh, flashMesh, molotovMesh, smokeMesh, stickyMesh } from './throwables.js';

const MODELS = {
    // what a hand throws, by its id in THROWS
    grenade: grenadeMesh,
    sticky: stickyMesh,
    fire: molotovMesh,
    dagger: daggerMesh,
    flash: flashMesh,
    smoke: smokeMesh,
    shell: shellMesh,
    rocket: rocketMesh,
    // what modes are about
    tag: tagMesh,
    bomb: bombMesh,
    // streaks, by their id
    uav: uavMesh,
    jam: jamMesh,
    ammo: ammoMesh,
    strike: strikeMesh,
    crate: crateMesh,
    slam: slamMesh,
    sentry: sentryMesh,
    drive: driveMesh,
    drone: droneMesh,
    // what the hand calls them with
    phone: phoneMesh,
    jammer: jammerMesh,
    pointer: pointerMesh,
    flare: flareMesh,
    torch: torchMesh,
    case: caseMesh,
    pouch: pouchMesh,
    remote: remoteMesh,
    // for the armour
    plate: plateMesh,
    vest: vestMesh
  },
  FOE = [7, 0.5, 0.4],
  FRIEND = [0.5, 1.8, 7],
  made = new Map();
export const PROPS = Object.keys(MODELS);
/** a copy to put into a scene, all copies share their geometry. foe: with red lamps instead of blue ones, for what belongs to somebody */
export function prop(id, foe = false) {
  const build = MODELS[id],
    looks = made.get(build) || made.set(build, {}).get(build);
  return (looks[foe] ||= build(glowMat(...(foe ? FOE : FRIEND)))).clone();
}
