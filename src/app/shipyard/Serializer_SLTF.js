
import { toSLEF } from './Serializer';


const CRLN = '\r\n';

function sanitizeUtf8(string) {
  if (typeof string !== 'string') return '';

  let result = '';

  for (let i = 0; i < string.length; i++) {
    const code = string.charCodeAt(i);

    if (code >= 0xD800 && code <= 0xDBFF) {
      const next = string.charCodeAt(i + 1);
      if (next >= 0xDC00 && next <= 0xDFFF) {
        result += string.slice(i, i + 2);
        i++; // Keep the valid surrogate pair.
      }
      // Otherwise skip the unpaired high surrogate.
    } else if (code < 0xDC00 || code > 0xDFFF) {
      result += string[i]; // Keep ordinary characters; skip unpaired lows.
    }
  }

  return result;
}

function escape(string, charactersToEscape) {
  let result = '';

  for (const character of string) {
    if (charactersToEscape.includes(character)) {
      result += '\\';
    }
    result += character;
  }

  return result;
}

function getModuleString(module, isWeapon = false) {
  if (module === null || module.getInfo()) return '-';

  const moduleName = module.ukName;
  const size = module.grp === 'bh' ? '' : module.class;
  const rating = module.grp === 'bh' ? '' : module.rating;
  const modifications = getModuleModificationsString(module);
  const mounting = isWeapon ? ' (' + getWeaponMounting(module) + ')': '';

  return (size + rating + ' ' + moduleName + mounting + ' ' + modifications).trim();
}

function getWeaponMounting(module) {
  switch (module.mount) {
    case 'F':
      return 'Fixed'
    case 'G':
      return 'Gimballed'
    case 'T':
      return 'Turreted'
  }
  throw 'Unknown weapon mount type';
}

/**
 * Get the module represented as a string
 * @param {array} slots
 * @param {string} type
 * @returns {array}
 */
function getModuleStrings(slots, type) {
  const isWeapon = (type === 'weapon');
  const isOptional =  (type === 'optional');

  const moduleStrings = slots.map(slot => getSlotType(slot, type) + ' | ' + getModuleString(slot.m, isWeapon));

  if (isOptional) {
    return moduleStrings.slice(0, -1); // Skip the (Advanced) Planetary Approach Suite module
  }
  return moduleStrings;
}

function getSlotType(slot, type) {
  switch (type) {
    case 'optional':
      return 'S' + slot.maxClass;
    case 'weapon':
      return ['U', 'S', 'M', 'L', 'H'][slot.maxClass];
    case 'utility':
      return 'U';
  }
  throw('Unknown value for type parameter');
}

function getModuleModificationsString(module) {
  if (module.preEngineered) {
    return '<Pre-Engineered>';
  }

  if (module.blueprint && module.blueprint.grade) {
    const blueprint = module.blueprint.name + ' G' + module.blueprint.grade;
    const experimentalEffect = module.blueprint.special ? ' + ' + module.blueprint.special.name : '';

    return '<' + escape(blueprint + experimentalEffect, '<>') + '>';
  }

  return '';
}

function getCoreModules(ship) {
  const core = [];
  core.push('ARM | ' + getModuleString(ship.bulkheads.m));
  core.push('PP  | ' + getModuleString(ship.standard[0].m));
  core.push('THR | ' + getModuleString(ship.standard[1].m));
  core.push('FSD | ' + getModuleString(ship.standard[2].m));
  core.push('LS  | ' + getModuleString(ship.standard[3].m));
  core.push('PD  | ' + getModuleString(ship.standard[4].m));
  core.push('SEN | ' + getModuleString(ship.standard[5].m));
  core.push('FT  | ' + getModuleString(ship.standard[6].m));
  return core;
}
function getOptionalModules(ship) {
  const modules = ship.internal;

  return getModuleStrings(modules, 'optional');
}
function getWeaponModules(ship) {
  const modules = ship.hardpoints.filter(item => item.isUtilityMount === false);

  return getModuleStrings(modules, 'weapon');
}
function getUtilityModules(ship) {
  const modules = ship.hardpoints.filter(item => item.isUtilityMount === true);

  return getModuleStrings(modules, 'utility');
}

// TODO: build a SLEF -> SLTF (and inverse) function

export function toSLTF(shipName, ship) {


  const slefData = toSLEF(shipName, ship)[0].data;

  console.log('slef', slefData);

  console.log(ship);

  const sltf = [];

  sltf.push('SLTF/1.0');
  sltf.push('Ship | ' + ship.name + ' <' + escape(sanitizeUtf8(shipName), '<>') + '>');
  sltf.push('');
  sltf.push('[Core]');
  sltf.push(...getCoreModules(ship));
  sltf.push('');
  sltf.push('[Optional]');
  sltf.push(...getOptionalModules(ship));
  sltf.push('');
  sltf.push('[Hardpoints]');
  sltf.push(...getWeaponModules(ship));
  sltf.push('');
  sltf.push('[Utility]');
  sltf.push(...getUtilityModules(ship));
  sltf.push(''); // trailing newline

  return sltf.join(CRLN);
}
