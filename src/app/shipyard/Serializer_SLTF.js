import { Modifications } from 'coriolis-data/dist';

const CRLN = '\r\n';

/**
 * Make sure the string is valid UTF8
 * @param {string} string
 * @returns {string}
 */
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

/**
 * Escape given characters in a string with a \
 * @param {string} string The string containing characters to escape
 * @param {string} charactersToEscape The characters to escape
 * @returns {string} The escaped string
 */
function escape(string, charactersToEscape) {
  charactersToEscape = (charactersToEscape || '') + '\\';
  let result = '';

  for (const character of string) {
    if (charactersToEscape.includes(character)) {
      result += '\\';
    }
    result += character;
  }

  return result;
}

/**
 * Get a string describing a fitted module
 * @param {object} module The module object from coriolis-data
 * @returns {string}
 */
function getModuleString(module) {
  if (module === null || module.getInfo()) return '-';

  const size = module.grp === 'bh' ? '' : module.class;
  const rating = module.grp === 'bh' ? '' : module.rating;
  const moduleName = getModuleName(module);
  const modifications = getModuleModificationsString(module);

  return (size + rating + ' ' + moduleName + ' ' + modifications).trim();
}

/**
 * Get the module represented as a string
 * @param {array} slots
 * @param {string} type
 * @returns {{string}[]}
 */
function getModuleStrings(slots, type) {
  const moduleStrings = slots.map(slot => getSlotType(slot, type) + ' | ' + getModuleString(slot.m));

  if (type === 'optional') {
    return moduleStrings.slice(0, -1); // Skip the (Advanced) Planetary Approach Suite module
  }
  return moduleStrings;
}

/**
 * Get the type of slot represented as a string
 * @param {string} slot
 * @param {string} type
 * @returns {string}
 */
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

/**
 * Get the (Official FDev, UK locale) name for this module
 * @param {object} module
 * @returns {string}
 */
function getModuleName(module) {
  const mountToMount = {F: 'Fixed', G: 'Gimballed', T: 'Turreted'};

  const mounting = module.mount ? ' [' + mountToMount[module.mount] + ']': '';
  const preEngineered = (module.preEngineered ? ' (Pre-Engineered)' : ''); // Unlike FDev, we add a ' ' (=space) character between the module name and the '(' character

  return module.ukName + mounting + preEngineered;
}

/**
 * Get the modifications (Blueprint + Expirimental) represented as a string
 * @param {object} module
 * @returns {string}
 */
function getModuleModificationsString(module) {
  if (!module.blueprint || !module.blueprint.grade) return '';

  // Note: Conflicting 'Overcharged' Blueprints exist due to FD's naming conventions.
  // Coriolis differentiates between the two by naming them 'Weapon_Overcharged' and 'MC_Overcharged'
  // However, since they both have a name value of 'Overcharged', we don't need to worry about that when serializing to SLTF.

  const blueprintNames = [];
  if (module.preEngineered) {
    for (const blueprint of module.preEngineered.blueprints) {
      const blueprintName = escape(Modifications.blueprints[ blueprint ].name, '<>+') + ' G' + module.preEngineered.grade; // With the current {2026-12-08} Coriolis data structure, all pre-engineered blueprint all have the same grade...
      blueprintNames.push(blueprintName);
    }
  } else { // user engineered module
    const blueprintName = escape(module.blueprint.name, '<>+') + ' G' + module.blueprint.grade;
    blueprintNames.push(blueprintName);
  }

  const experimentalEffect = (module.blueprint && module.blueprint.special) ? ' + ' + escape(module.blueprint.special.name, '<>+') : '';

  if (blueprintNames.length > 0) {
    return '<' + blueprintNames.join(', ') + experimentalEffect + '>';
  }

  return '';
}

/**
 * Get the array of core modules, each represented as a string, for this ship
 * @param {object} ship
 * @returns {{string}[]}
 */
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

/**
 * Get the array of optional internal modules, each represented as a string, for this ship
 * @param ship
 * @returns{{string}[]}
 */
function getOptionalModules(ship) {
  const modules = ship.internal;

  return getModuleStrings(modules, 'optional');
}

/**
 * Get the array of weapon modules, each represented as a string, for this ship
 * @param ship
 * @returns{{string}[]}
 */
function getWeaponModules(ship) {
  const modules = ship.hardpoints.filter(item => item.isUtilityMount === false);

  return getModuleStrings(modules, 'weapon');
}

/**
 * Get the array of utility modules, each represented as a string, for this ship
 * @param ship
 * @returns{{string}[]}
 */
function getUtilityModules(ship) {
  const modules = ship.hardpoints.filter(item => item.isUtilityMount === true);

  return getModuleStrings(modules, 'utility');
}

/**
 * Serialize a ship into SLTF format
 * @param {string} shipName
 * @param {object} ship
 * @returns {*}
 */
export function toSLTF(shipName, ship) {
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
