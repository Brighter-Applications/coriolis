import { Ships, Modules } from 'coriolis-data/dist';
import {shipFromSlefFormat} from './ImportFormatsInara';

/**
 * Split a plain-text string into an array of lines, trimming leading and trailing whitespace, collapsing multiple consecutive white into a single space, and skipping empty lines
 * @param {string} lines
 * @returns {array}
 */
function getPlainTextLines(lines) {
  return lines.split(/\r?\n/)
    .map(line => line.replace(/\s+/g, ' ').trim())
    .filter(line => line !== '');
}

/**
 * Get the part of a string that is enclosed by (non-escaped) < and > characters
 * @param {string} str
 * @returns {string}
 */
function getAngleBracketEnclosedString(str) {
  let start = -1;

  for (let i = 0; i < str.length; i++) { // Find the first non-escaped '<' character
    if (str[i] === '\\') {
      i++; // Skip the next (=escaped) character
    } else if (str[i] === '<') {
      start = i + 1;
      break;
    }
  }

  if (start > 0) {
    for (let i = start; i < str.length; i++) { // Find the first matching non-escaped '>' character
      if (str[i] === '\\') {
        i++; // Skip the next (=escaped) character
      } else if (str[i] === '>') {
        return str.slice(start, i);
      }
    }
  }

  return '';
}

/**
 * Unescape given escaped characters in a string
 * @param {string} str The string to unescape
 * @param {string} charactersToUnescape The characters to unescape
 * @returns {string} The unescaped string
 */
function unescape(str, charactersToUnescape) {
  let result = '';
  let escaped = false;

  for (let i = 0; i < str.length; i++) {
    if (escaped) {
      if (charactersToUnescape.includes(str[i])) {
        result += str[i];
      } else {
        result += '\\';
        result += str[i];
      }
      escaped = false;
    } else if (str[i] === '\\') {
      escaped = true;
    } else {
      result += str[i];
    }
  }

  if (escaped) { // Preserve any trailing backslash that wasn't escaping anything.
    result += '\\';
  }

  return result;
}

/**
 * Get a module of a certain type
 * @param {string} lines
 * @param {string} type
 * @returns {string}
 */
function getModuleLinesByType(lines, type) {
  const startRegEx = new RegExp(`\\[\s*${type}\s*\\]`, 'i');
  const endRegEx = new RegExp(`\[\s*[a-z]+\]`, 'i');

  let modulesBlockStart = 0;
  let modulesBlockEnd = 0;
  for (let i = 2; i < lines.length; i++) {
    if (modulesBlockStart === 0 && startRegEx.test(lines[i])) {
      modulesBlockStart = i;
    } else if (modulesBlockStart > 0) {
      if (endRegEx.test(lines[i])) {
        modulesBlockEnd = i;
        break;
      } else if (i === lines.length - 1) {
        modulesBlockEnd = lines.length;
        break;
      }
    }
  }

  return lines.slice(modulesBlockStart, modulesBlockEnd);
}

/**
 * Get the type of ship, in lower case (i.e. 'sidewinder')
 * @param {string} line
 * @returns {string|null} The type of ship if found, null otherwise
 */
function getShipType(line) {
  const matches = line.match(/Ship \| ([^<]+)/);
  if (!matches) {
    throw 'Unknown ship type "' + shipType + '"';
  }
  return matches[1].trim().toLowerCase();
}

/**
 * Get the name given to this ship build by the user
 * @param {string} line
 * @returns {string} The name of the ship, or an empty string otherwise
 */
function getShipName(line) {
  if (line.substring(0, 6).toLowerCase() !== 'ship |') return '';
  return unescape(getAngleBracketEnclosedString(line), '<>');
}

/**
 * Get the ship type, and ship object
 * @param {string} line
 * @returns {(string|Object)[]|null}
 */
function getShip(line) {
  const shipType = getShipType(line);
  const shipName = getShipName(line);

  for (let ship in Ships) {
    if (Ships[ship].properties.name.toLowerCase() === shipType) {
      return [
        ship.toLowerCase(), // The Elite: Dangerous name for this ship model, in lower case
        shipName,
        Ships[ship],
      ];
    }
  }

  throw 'Could not find ship of type "' + shipType + '"';
}

/**
 * Get the slot type
 * @param {string} line
 * @returns {string}
 */
function getSlot(line) {
  return line.match(/^([a-z0-9]+)\s*\|/i)[1].toLowerCase();
}

/**
 * Get the ukName for a module
 * @param {string} line
 * @returns {string}
 */
function getModuleName(line) {
  return line.match(/^[a-z0-9]+\s*\|([^<]+)/i)[1].toLowerCase().trim();
}

/**
 * Get the size of a module
 * @param {string} line
 * @return {string}
 */
function getSlotSize(line) {
  return line.match(/^([a-z0-9]+)\s*\|/i)[1].toLowerCase().trim();
}

function getEngineeringNames(line) {
  const str = getAngleBracketEnclosedString(line);

  let index = -1; // position of the '+' character
  for (let i = 0; i < str.length; i++) {
    if (str[i] === '\\') {
      i++; // Skip the escaped character
    } else if (str[i] === '+') {
      index = i;
      break;
    }
  }

  const blueprintNames = unescape((index >= 0 ? str.slice(0, index) : str), '<>+').trim() || null;
  const experimentalEffect = unescape((index >= 0 ? str.slice(index + 1) : ''), '<>+').trim() || null;

  return [
    blueprintNames,
    experimentalEffect
  ];
}

/**
 * Get the armour module object
 * @param {string} ship
 * @param {string} armourName
 * @returns {{Slot: string, Item: string, On: boolean}}
 */
function getArmourModuleObject(ship, armourName) {
  const bh = Modules.standard.bh;
  for (let i = 0; i < bh.length; i++) {
    if (bh[i]['ship'].toLowerCase() === ship && bh[i]['name'].toLowerCase() === armourName) {
      return {
        "Slot": "Armour",
        "Item": bh[i]['symbol'],
        "On": true
      };
    }
  }

  return getDefaultArmourModuleObject(ship);
}

/**
 * Get the default armour module for a ship
 * @param {string} ship
 * @returns {{Slot: string, Item: string, On: boolean}}
 */
function getDefaultArmourModuleObject(ship) {
  const bh = Modules.standard.bh;
  for (let i = 0; i < bh.length; i++) {
    if (bh[i]['ship'].toLowerCase() === ship && bh[i]['cost'] === 0) {
      return {
        "Slot": "Armour",
        "Item": bh[i]['symbol'],
        "On": true
      };
    }
  }
  throw 'Could not find default armour module for ship ' + ship + '.';
}

/**
 * Get the (static) Cargo Hatch module object
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number}}
 */
function getCargoHatchObject() {
  return {
    "Slot": "CargoHatch",
    "Item": "modularcargobaydoor",
    "On": true,
    "Priority": 0
  };
}

/**
 * Get a core module object
 * @param {string} slot
 * @param {string} moduleName
 * @param {object} shipData
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number}}
 */
function getCoreModuleObject(slot, moduleName, shipData) {
  const slotToGroup = {pp: 'pp', thr: 't', fsd: 'fsd', ls: 'ls', pd: 'pd', sen: 's', ft: 'ft'};
  const slotToSlotName = {pp: 'PowerPlant', thr: 'MainEngines', fsd: 'FrameShiftDrive', ls: 'LifeSupport', pd: 'PowerDistributor', sen: 'Radar', ft: 'FuelTank'};

  const modules = Modules.standard[slotToGroup[slot]];
  for (let i = 0; i < modules.length; i++) {
    const classRatingName = (modules[i].class + modules[i].rating + ' ' + modules[i].ukName).toLowerCase();
    if (classRatingName === moduleName){
      return {
        "Slot": slotToSlotName[slot],
        "Item": modules[i]['symbol'],
        "On": true,
        "Priority": 0
      };
    }
  }
  return getDefaultCoreModuleObject(shipData, slot, slotToGroup[slot], slotToSlotName[slot]);
}

/**
 * Get the default core module symbol for a ship
 * @param {object} shipData
 * @param {string} slot
 * @param {string} slotGroup
 * @param {string} slotName
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number}}
 */
function getDefaultCoreModuleObject(shipData, slot, slotGroup, slotName) {
  const slotToIndex = {pp: 0, thr: 1, fsd: 2, ls: 3, pd: 4, sen: 5, ft: 6};
  const defaultClassRating = shipData.defaults.standard[ slotToIndex[slot] ];
  const modules = Modules.standard[ slotGroup ];
  for (let i = 0; i < modules.length; i++) {
    const classRating = modules[i].class + modules[i].rating;
    if (classRating === defaultClassRating) {
      return {
        "Slot": slotName,
        "Item": modules[i]['symbol'],
        "On": true,
        "Priority": 0
      };
    }
  }

  throw 'Could not find default '+slotName+' module for ship '+ship+'.';
}

/**
 * Get a weapon module object for a certain slot
 * @param slot
 * @param slotSizeCount
 * @param moduleName
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number}|null}
 */
function getWeaponModuleObject(slot, slotSizeCount, moduleName) {
  const mountToMount = {F: 'Fixed', G: 'Gimballed', T: 'Turreted'};
  const slotToSlot = {h: 'Huge', l: 'Large', m: 'Medium', s: 'Small'}
  const moduleGroups = Modules.hardpoints;
  for (const grp of Object.keys(moduleGroups)) {
    const modules = moduleGroups[grp];
    for (let i = 0; i < modules.length; i++) {
      if (modules[i].class === 0) continue; // Skip utility modules
      let classRatingNameMount = (modules[i].class + modules[i].rating + ' ' + modules[i].ukName + ' (' + mountToMount[ modules[i].mount ] + ')').toLowerCase();
      if (classRatingNameMount === moduleName) {
        return {
          "Slot": slotToSlot[slot] + 'Hardpoint' + slotSizeCount,
          "Item": modules[i].symbol,
          "On": true,
          "Priority": 0,
        }
      }
    }
  }

  return null;
}

/**
 * Get a utility module object for a certain slot
 * @param {string} slot
 * @param {number} slotCount
 * @param {string} moduleName
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number}|null}
 */
function getUtilityModuleObject(slot, slotCount, moduleName) {
  const moduleGroups = Modules.hardpoints;
  for (const grp of Object.keys(moduleGroups)) {
    const modules = moduleGroups[grp];
    for (let i = 0; i < modules.length; i++) {
      if (modules[i].class > 0) continue; // Skip weapon modules

      let classRatingName = (modules[i].class + modules[i].rating + ' ' + modules[i].ukName).toLowerCase();
      if (classRatingName === moduleName) {
        return {
          "Slot": 'TinyHardpoint' + slotCount,
          "Item": modules[i].symbol,
          "On": true,
          "Priority": 0,
        }
      }
    }
  }

  return null;
}

/**
 * Get a optional internal module object for a certain slot
 * @param {string} slot
 * @param {string} slotSize
 * @param {number} slotCount
 * @param {string} moduleName
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number}|null}
 */
function getOptionalModuleObject(slot, slotSize, slotCount, moduleName) {
  const moduleGroups = Modules.internal;

  for (const grp of Object.keys(moduleGroups)) {
    const modules = moduleGroups[grp];
    for (let i = 0; i < modules.length; i++) {
      let classRatingName = (modules[i].class + modules[i].rating + ' ' + modules[i].ukName).toLowerCase();
      if (classRatingName === moduleName) {
        return {
          "Slot": 'Slot' + String(slotCount).padStart(2, '0') + '_Size' + slotSize,
          "Item": modules[i].symbol, // TODO: check if symbol names are required to be lower case? if not, remove the .toLowerCase() from all symbol assignments like this one
          "On": true,
          "Priority": 0,
        }
      }
    }
  }

  return null;
}

function getEngineeringObject(line) {

  // const [blueprintNames, experimentalEffect] = getEngineeringNames(line);
  //
  // console.log({
  //   line: line,
  //   blueprintNames: blueprintNames,
  //   experimentalEffect: experimentalEffect,
  // });

  /*
  "Engineering": {
    "BlueprintName": "ShieldGenerator_Reinforced",
    "Level": 5,
    "Quality": 1,
    "ExperimentalEffect": "special_shield_thermic",
    "Modifiers": [
      // ...
    ]
  }
  */

  return {};
}

/**
 * Get all core modules as an array
 * @param {string} ship
 * @param {string} lines
 * @param {object} shipData
 * @returns {(string|{Slot: string, Item: string, On: boolean, Priority: number})[]}
 */
function getCoreModules(ship, lines, shipData) {
  const slotToIndex = {arm: 0, ch: 1, pp: 2, thr: 3, fsd: 4, ls: 5, pd: 6, sen: 7, ft: 8};
  const coreModuleLines = getModuleLinesByType(lines, 'core');

  const coreModules = new Array(9).fill(null);
  for (let i = 1; i < coreModuleLines.length; i++) {
    const slot = getSlot(coreModuleLines[i]);
    const moduleName = getModuleName(coreModuleLines[i]);

    // TODO: handle Blueprint(s) and Experimental Effect
    const engineeringObject = getEngineeringObject(coreModuleLines[i])


    if (slot === 'arm') {
      coreModules[ slotToIndex[slot] ] = getArmourModuleObject(ship, moduleName);
    } else {
      coreModules[ slotToIndex[slot] ] = getCoreModuleObject(slot, moduleName, shipData);
    }
  }
  coreModules[ slotToIndex['ch'] ] = getCargoHatchObject(); // the cargo hatch is always the exact same module

  return coreModules;
}

/**
 * Get all the defined weapon module objects
 * @param lines
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number}[]}
 */
function getWeaponModules(lines) {
  const slotsCount = {h: 0, l: 0, m: 0, s: 0};
  const weaponModuleLines = getModuleLinesByType(lines, 'hardpoints');

  const weaponModules = [];
  for (let i = 1; i < weaponModuleLines.length; i++) {
    const slot = getSlot(weaponModuleLines[i]);
    const slotSize = getSlotSize(weaponModuleLines[i]);
    const moduleName= getModuleName(weaponModuleLines[i]);
    slotsCount[slotSize]++;

    const weaponModule = getWeaponModuleObject(slot, slotsCount[slotSize], moduleName);
    if (weaponModule !== null) {
      weaponModules.push(weaponModule);
    }
  }

  return weaponModules;
}

/**
 * Get all the defined utility module objects
 * @param {array} lines
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number}[]}
 */
 function getUtilityModules(lines) {
  const utilityModuleLines = getModuleLinesByType(lines, 'utility');

  let slotCount = 0;
  const utilityModules = [];
  for (let i = 1; i < utilityModuleLines.length; i++) {
    const slot = getSlot(utilityModuleLines[i]);
    const moduleName= getModuleName(utilityModuleLines[i]);
    slotCount++;

    const utilityModule = getUtilityModuleObject(slot, slotCount, moduleName);
    if (utilityModule !== null) {
      utilityModules.push(utilityModule);
    }
  }

  return utilityModules;
}

/**
 * Get all the optional internal module objects
 * @param {array} lines
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number}[]}
 */
function getOptionalModules(lines) {
  const optionalModuleLines = getModuleLinesByType(lines, 'optional');
  let slotCount = 0;

  const optionalModules = [];
  for (let i = 1; i < optionalModuleLines.length; i++) {
    const slot = getSlot(optionalModuleLines[i]);
    const slotSize = getSlotSize(optionalModuleLines[i]).slice(1);
    const moduleName= getModuleName(optionalModuleLines[i]);
    slotCount++;

    const optionalModule = getOptionalModuleObject(slot, slotSize, slotCount, moduleName)
    if (optionalModule !== null) {
      optionalModules.push(optionalModule);
    }
  }

  return optionalModules;
}

function getAllModules(ship, lines, shipData) {
  const modules = [];

  modules.push(... getCoreModules(ship, lines, shipData));
  modules.push(... getWeaponModules(lines));
  modules.push(... getUtilityModules(lines));
  modules.push(... getOptionalModules(lines));

  return modules;
}

/**
 * Test if importString matches our own Coriolis.io single ship export JSON format signature
 * @param importString the plain-text string to check for a signature match
 * @returns {boolean} true if importString matches the signature, false otherwise
 */
export function isSltfFormat(importString) {
  const lines = getPlainTextLines(importString);

  return (lines[0].match(/SLTF\/\d\.\d+/) !== null);
}

/**
 * Import a text build from Coriolis SLTF plain-text format
 * @param  {string} importString The plain-text string in SLTF format
 */
export function shipFromSltfFormat(importString) {
  const lines = getPlainTextLines(importString);
  const [ship, shipName, shipData] = getShip(lines[1]);
  const modules = getAllModules(ship, lines, shipData);

  console.log(modules); // TODO: REMOVE ME!!!

  // TODO: it would be cleaner to just return the SLEF data, and let a wrapper call shipFromSlefFormat()
  return shipFromSlefFormat([{
    header: {appName: 'Coriolis', appVersion: '1.0',appURL: 'https://coriolis.io/'},
    data: {
      Ship: ship,
      ShipName: shipName,
      Modules: modules,
    },
  }]);
}
