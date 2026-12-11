import { Ships, Modules, Modifications } from 'coriolis-data/dist';

// ---[ generic helper functions ]-------------------------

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
 * Split a string by unescape (by a backslash) delimiter
 * @param {string} str The string to split
 * @param {string} delimiter The split upon
 * @returns {{string}[]} The string split into an array strings
 */
function splitByUnescapedDelimiterAndTrim(str, delimiter) {
  let start = 0;
  let backslashes = 0;

  const result = [];
  for (let i = 0; i < str.length; i++) {
    if (str[i] === '\\') {
      backslashes++;
    } else {
      if (str[i] === delimiter && backslashes % 2 === 0) { // delimiter, preceded by an odd number of consecutive backslashes
        result.push(str.slice(start, i));
        start = i + 1;
      }
      backslashes = 0;
    }
  }
  result.push(str.slice(start)); // add any remaining elements

  return result.map(blueprintName => blueprintName.trim());
}

/**
 * Round a float to the given number of decimal places
 * @param {number|null} number The number to round
 * @param {number} decimalPlaces The number of decimal places
 * @returns {number|null} The rounded number
 */
function roundTo(number, decimalPlaces) {
  if (number === null) return null;

  const factor = Math.pow(10, decimalPlaces || 0);

  return Math.round(number * factor) / factor;
}

/**
 * Strip any line comment from lines in the given array of lines
 * @param {{string}[]} lines The array of lines
 * @returns {{string}[]} The array of lines with comments removed
 */
function stripLineComments(lines) {
  return lines.map(line =>
    splitByUnescapedDelimiterAndTrim(line, "#")[0]
  );
}

// ---[ lookup functions ]-------------------------

/**
 * Get the fdev key for a blueprint
 * @param {string} moduleGroup
 * @param {string} blueprintName
 * @returns {{string}|null}
 */
function lookupBlueprintKey(moduleGroup, blueprintName) {
  if (blueprintName === null) return null;

  blueprintName = blueprintName.toLowerCase();
  for (const blueprint of Object.keys(Modifications.modules[ moduleGroup ].blueprints)) {
    if (Modifications.blueprints[ blueprint ].name.toLowerCase() === blueprintName) {
      return Modifications.blueprints[ blueprint ].fdname;
    }
  }
  return null;
}

/**
 * Get the Label for a blueprint feature
 * @param {string} moduleGroup
 * @param {string} blueprintFeatureName
 * @returns {{string}|null}
 */
function lookupBlueprintFeatureLabel(moduleGroup, blueprintFeatureName) {
  if (blueprintFeatureName === null) return null;

  blueprintFeatureName = blueprintFeatureName.toLowerCase();
  for (const moduleModification of Modifications.modules[ moduleGroup ].modifications) {
    if (moduleModification.feature.toLowerCase() === blueprintFeatureName) {
      return moduleModification.fDevName;
    }
  }
  return null;
}

/**
 * Get the fdev key for an experimental effect
 * @param {string} moduleGroup
 * @param {string} experimentalEffectName
 * @returns {{string}|null}
 */
function lookupExperimentalEffectKey(moduleGroup, experimentalEffectName) {
  if (experimentalEffectName === null) return null;

  experimentalEffectName = experimentalEffectName.toLowerCase();
  for (const special of Modifications.modules[ moduleGroup ].specials) {
    if (Modifications.specials[ special ].name.toLowerCase() === experimentalEffectName) {
      return Modifications.specials[ special ].edname;
    }
  }
  return null;
}

/**
 * Get the Value (=cost) of a module
 * @param {string} moduleType
 * @param {string} moduleGroup
 * @param {string} moduleSymbol
 * @returns {number|null}
 */
function lookupModuleValue(moduleType, moduleGroup, moduleSymbol) {
  if (moduleSymbol === null) return null;

  moduleSymbol = moduleSymbol.toLowerCase();
  for (const module of Modules[ moduleType ][ moduleGroup ]) {
    if (module.symbol.toLowerCase() === moduleSymbol) {
      return module.cost;
    }
  }
  return null;
}

function lookupHullValue(ship) {
  return Ships[ ship].properties.hullCost;
}

// ---[ SLTF line functions ]-------------------------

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
 * Get a module of a certain type
 * @param {{string}[]} lines
 * @param {string} type
 * @returns {{string}[]}
 */
function getModuleLinesByType(lines, type) {
  const blockStartRegEx = new RegExp(`\^\s*\\[\s*${type}\s*\]\s*$`, 'i');
  const blockEndRegEx = new RegExp(`\^\s*\\[\s*[a-z]+\s*\]\s*$`, 'i');

  let modulesBlockStart = 0;
  let modulesBlockEnd = 0;
  for (let i = 2; i < lines.length; i++) {
    if (modulesBlockStart === 0 && blockStartRegEx.test(lines[i])) {
      modulesBlockStart = i;
    } else if (modulesBlockStart > 0) {
      if (blockEndRegEx.test(lines[i])) {
        modulesBlockEnd = i;
        break;
      } else if (i === lines.length - 1) {
        modulesBlockEnd = lines.length;
        break;
      }
    }
  }

  return stripLineComments(lines.slice(modulesBlockStart, modulesBlockEnd));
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
 * Get the size of a module
 * @param {string} line
 * @return {string}
 */
function getSlotSize(line) {
  return line.match(/^([a-z0-9]+)\s*\|/i)[1].toLowerCase().trim();
}

/**
 * Get the ukName for a module
 * @param {string} line
 * @returns {string}
 */
function getModuleName(line) {
  return line.match(/^[a-z0-9]+\s*\|([^<]+)/i)[1].toLowerCase().trim();
}

function getEngineeringStrings(line) {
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

  const blueprints = unescape((index >= 0 ? str.slice(0, index) : str), '<>+').trim() || null;
  const experimentalEffect = unescape((index >= 0 ? str.slice(index + 1) : ''), '<>+').trim() || null;

  return [
    blueprints ? splitByUnescapedDelimiterAndTrim(blueprints, ',') : [],
    experimentalEffect
  ];
}

// ---[ Engineering functions ]-------------------------

function getModifiedFeatureValue(featureName, featureOriginalValue, featureModificationValue, modificationMethod) {
  let modifiedFeatureValue = null;
  if (modificationMethod === 'overwrite') {
    // NOTE: in practice this currently {2026-12-09} only applies to blueprint features `burst` and `burstrof`, which are only
    //       applicable to merc coin pre-engineered modules: 'Double Screaming Fragment Cannon', and 'Rapid Phase Multi-Cannon'.
    //       However, the value is not represented in Game's loadout event for these modules...

    // modifiedFeatureValue = featureModificationValue; // ...therefore, we omit setting a value.
  } else if (modificationMethod === 'multiplicative') {
    modifiedFeatureValue = featureOriginalValue + featureOriginalValue * featureModificationValue;
  } else if (featureName === 'explres' || featureName === 'kinres' || featureName === 'thermres' || featureName === 'causres') {
    // Resistance modification have a method === 'additive', but use a separate formula
    modifiedFeatureValue = featureOriginalValue + (1 - featureOriginalValue) * featureModificationValue;
  } else if (modificationMethod === 'additive') {
    modifiedFeatureValue = featureOriginalValue + featureModificationValue;
  }
  return modifiedFeatureValue;
}

function getBlueprintNameAndGrade(blueprintString) {
  const blueprintName = blueprintString.match(/^\s*(.+)\s+G\d$/)[1].toLowerCase();
  const blueprintGrade = Number(blueprintString.match(/^.+\s+G(\d)$/)[1]);

  return [blueprintName, blueprintGrade];
}

function getBlueprintFeaturesForGrade(moduleGroup, blueprintName, blueprintGrade) {
  const blueprintsAvailableForModule = Object.keys(Modifications.modules[ moduleGroup ].blueprints);
  for (const blueprintForModule of blueprintsAvailableForModule) {
    const blueprint = Modifications.blueprints[blueprintForModule];

    if (blueprint.name.toLowerCase() === blueprintName) {
      return blueprint.grades[blueprintGrade].features;
    }
  }

  return null;
}

function getBestBlueprintFeatureValue(blueprintFeatureValues, higherIsBetter) {
  return blueprintFeatureValues.sort((a, b) => higherIsBetter ? b - a : a - b)[0];
}


/**
 * Adds applicable feature modifications to the modifiers array
  * @param {object} module The module to modify the feature for
 * @param {string} featureName Feature name
 * @param {object} moduleOriginalFeatureValues Map for the module original feature values
 * @param {number} targetValue The target value for a feature
 * @returns {object}
 */
function applyFeatureModifier(module, featureName, moduleOriginalFeatureValues, targetValue) {
  if (!moduleOriginalFeatureValues[ featureName ]) { // TODO: this array is modified by reference. Check if we want to move it
    moduleOriginalFeatureValues[ featureName ] = module[ featureName ];
  }

  const modification = Modifications.modifications[ featureName ];
  if (modification.type === 'object') {
    // Object-type modifications (e.g. damagedist) represent an overwrite value, completely replacing the original value
    // However, this feature is not represented in SLEF export for these modules(?), and therefore we omit pushing this info onto the modifiers array
    return null;
  }

  const label = lookupBlueprintFeatureLabel(module.grp, featureName);
  const modifiedValue = getModifiedFeatureValue(featureName, moduleOriginalFeatureValues[ featureName ], targetValue, modification.method);

  return {
    Label: label,
    Value: roundTo(modifiedValue, 6), // TODO: add rounding (either Integer or Float) to coriolis-data in Modifications.modifications
    OriginalValue: moduleOriginalFeatureValues[ featureName ],
    LessIsGood: modification.higherbetter ? 0 : 1,
  };
}

// ---[ get SLEF objects functions ]-------------------------

/**
 * Get the armour module object
 * @param {string} ship
 * @param {string} armourName
 * @param {{string}[]} blueprints
 * @param {string} experimentalEffect
 * @returns {{Slot: string, Item: string, On: boolean}}
 */
function getArmourModuleObject(ship, armourName, blueprints, experimentalEffect) {
  const modules = Modules.standard.bh;
  for (let i = 0; i < modules.length; i++) {
    const bhShip = modules[i].ship.toLowerCase();
    const preEngineered = modules[i].preEngineered ? ' (Pre-Engineered)' : '';
    const bhArmour = (modules[i].name + preEngineered).toLowerCase()

    if (bhShip === ship && bhArmour === armourName) {
      const module = {
        Slot: 'Armour',
        Item: modules[i].symbol.toLowerCase(), // Journal Loadout event json has this in lower case for some reason
        On: true,
        Priority: 0,
        Health: 1,
        Value: lookupModuleValue('standard', 'bh', modules[i].symbol),
      };

      const engineeringObject = getEngineeringObject(modules[i], blueprints, experimentalEffect)
      if (engineeringObject) {
        module.Engineering = engineeringObject;
      }

      return module;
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
  const modules = Modules.standard.bh;
  for (let i = 0; i < modules.length; i++) {
    if (modules[i]['ship'].toLowerCase() === ship && modules[i]['cost'] === 0) {
      return {
        Slot: 'Armour',
        Item: modules[i].symbol.toLowerCase(), // Journal Loadout event json has this in lower case for some reason
        On: true,
        Priority: 0,
        Health: 1,
        Value: lookupModuleValue('standard', 'bh', modules[i].symbol),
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
    Slot: 'CargoHatch',
    Item: 'modularcargobaydoor',
    On: true,
    Priority: 0,
    Health: 1,
  };
}

/**
 * Get the (static) Vessel Voic module object
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number}}
 */
function getVesselVoiceObject() {
  return {
    Slot: 'VesselVoice',
    Item: 'voicepack_verity',
    On: true,
    Priority: 1,
    Health: 1,
  };
}

/**
 * Get the (static) Ship Cockpit module object
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number}}
 */
function getShipCockpitObject(ship) {
  return {
    Slot: 'ShipCockpit',
    Item: ship + '_cockpit',
    On: true,
    Priority: 1,
    Health: 1,
  };
}

/**
 * Get a core module object
 * @param {string} slot
 * @param {string} moduleName
 * @param {{string}[]} blueprints
 * @param {string} experimentalEffect
 * @param {object} shipData
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number}}
 */
function getCoreModuleObject(slot, moduleName, blueprints, experimentalEffect, shipData) {
  const slotToGroup = {pp: 'pp', thr: 't', fsd: 'fsd', ls: 'ls', pd: 'pd', sen: 's', ft: 'ft'};
  const slotToSlotName = {pp: 'PowerPlant', thr: 'MainEngines', fsd: 'FrameShiftDrive', ls: 'LifeSupport', pd: 'PowerDistributor', sen: 'Radar', ft: 'FuelTank'};

  const modules = Modules.standard[slotToGroup[slot]];
  for (let i = 0; i < modules.length; i++) {
    const preEngineered = modules[i].preEngineered ? ' (Pre-Engineered)' : '';
    const classRatingName = (modules[i].class + modules[i].rating + ' ' + modules[i].ukName + preEngineered).toLowerCase();
    if (classRatingName === moduleName) {
      const module = {
        Slot: slotToSlotName[slot],
        Item: modules[i].symbol.toLowerCase(), // Journal Loadout event json has this in lower case for some reason
        On: true,
        Priority: 0,
        Health: 1,
        Value: lookupModuleValue('standard', slotToGroup[slot], modules[i].symbol),
      };

      const engineeringObject = getEngineeringObject(modules[i], blueprints, experimentalEffect);
      if (engineeringObject) {
        module.Engineering = engineeringObject;
      }

      return module;
    }
  }
  return getDefaultCoreModuleObject(shipData, slot, slotToGroup[slot], slotToSlotName[slot]);
}

/**
 * Get the default core module symbol for a ship
 * @param {object} shipData
 * @param {string} slot
 * @param {string} moduleGroup
 * @param {string} slotName
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number}}
 */
function getDefaultCoreModuleObject(shipData, slot, moduleGroup, slotName) {
  const slotToIndex = {pp: 0, thr: 1, fsd: 2, ls: 3, pd: 4, sen: 5, ft: 6};
  const defaultClassRating = shipData.defaults.standard[ slotToIndex[slot] ];
  const modules = Modules.standard[ moduleGroup ];
  for (let i = 0; i < modules.length; i++) {
    const classRating = modules[i].class + modules[i].rating;
    if (classRating === defaultClassRating) {
      return {
        Slot: slotName,
        Item: modules[i].symbol.toLowerCase(), // Journal Loadout event json has this in lower case for some reason
        On: true,
        Priority: 0,
        Health: 1,
        Value: lookupModuleValue('standard', moduleGroup, modules[i].symbol),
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
 * @param {{string}[]} blueprints
 * @param {string} experimentalEffect
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number}|null}
 */
function getWeaponModuleObject(slot, slotSizeCount, moduleName, blueprints, experimentalEffect) {
  const mountToMount = {F: 'Fixed', G: 'Gimballed', T: 'Turreted'};
  const slotToSlot = {h: 'Huge', l: 'Large', m: 'Medium', s: 'Small'}

  const moduleGroups = Modules.hardpoints;
  for (const grp of Object.keys(moduleGroups)) {
    const modules = moduleGroups[grp];
    for (let i = 0; i < modules.length; i++) {
      if (modules[i].class === 0) continue; // Skip utility modules

      const mount = modules[i].mount ? ' [' + mountToMount[ modules[i].mount ] + ']' : '';
      const preEngineered = modules[i].preEngineered ? ' (Pre-Engineered)' : '';
      const classRatingNameMount = (modules[i].class + modules[i].rating + ' ' + modules[i].ukName + mount + preEngineered).toLowerCase();

      if (classRatingNameMount === moduleName) {
        const module = {
          Slot: slotToSlot[slot] + 'Hardpoint' + slotSizeCount,
          Item: modules[i].symbol.toLowerCase(), // Journal Loadout event json has this in lower case for some reason
          On: true,
          Priority: 0,
        };
        if (modules[i].clip) {
          module.AmmoInClip = modules[i].clip;
        }
        if (modules[i].ammo) {
          module.AmmoInHopper = modules[i].ammo; // TODO: compensate for blueprints that modify ammo capacity
        }
        module.Health = 1;
        module.Value = lookupModuleValue('hardpoints', grp, modules[i].symbol);


        const engineeringObject = getEngineeringObject(modules[i], blueprints, experimentalEffect);
        if (engineeringObject) {
          module.Engineering = engineeringObject;
        }

        return module;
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
 * @param {{string}[]} blueprints
 * @param {string} experimentalEffect
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number}|null}
 */
function getUtilityModuleObject(slot, slotCount, moduleName, blueprints, experimentalEffect) {
  const moduleGroups = Modules.hardpoints;
  for (const grp of Object.keys(moduleGroups)) {
    const modules = moduleGroups[grp];
    for (let i = 0; i < modules.length; i++) {
      if (modules[i].class > 0) continue; // Skip weapon modules

      const preEngineered = modules[i].preEngineered ? ' (Pre-Engineered)' : '';
      const classRatingName = (modules[i].class + modules[i].rating + ' ' + modules[i].ukName + preEngineered).toLowerCase();
      if (classRatingName === moduleName) {
        const module = {
          Slot: 'TinyHardpoint' + slotCount,
          Item: modules[i].symbol.toLowerCase(), // Journal Loadout event json has this in lower case for some reason
          On: true,
          Priority: 0,
          Health: 1,
          Value: lookupModuleValue('hardpoints', grp, modules[i].symbol),
        };

        const engineeringObject = getEngineeringObject(modules[i], blueprints, experimentalEffect);
        if (engineeringObject) {
          module.Engineering = engineeringObject;
        }

        return module;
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
 * @param {{string}[]} blueprints
 * @param {string} experimentalEffect
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number}|null}
 */
function getOptionalModuleObject(slot, slotSize, slotCount, moduleName, blueprints, experimentalEffect) {
  const moduleGroups = Modules.internal;

  for (const grp of Object.keys(moduleGroups)) {
    const modules = moduleGroups[grp];
    for (let i = 0; i < modules.length; i++) {

      const preEngineered = modules[i].preEngineered ? ' (Pre-Engineered)' : '';
      const classRatingName = (modules[i].class + modules[i].rating + ' ' + modules[i].ukName + preEngineered).toLowerCase();
      if (classRatingName === moduleName) {
        const module = {
          Slot: 'Slot' + String(slotCount).padStart(2, '0') + '_Size' + slotSize,
          Item: modules[i].symbol.toLowerCase(), // Journal Loadout event json has this in lower case for some reason
          On: true,
          Priority: 0,
          Health: 1,
          Value: lookupModuleValue('internal', grp, modules[i].symbol),
        };

        const engineeringObject = getEngineeringObject(modules[i], blueprints, experimentalEffect);
        if (engineeringObject) {
          module.Engineering = engineeringObject;
        }

        return module;
      }
    }
  }

  return null;
}

function getEngineeringObject(module, blueprints, experimentalEffect) {
  if (blueprints.length === 0) return null;

  const moduleMainBlueprint = {};
  const moduleOriginalFeatureValues = {};

  const modifiers = [];
  for (const blueprintString of blueprints) {
    const [blueprintName, blueprintGrade] = getBlueprintNameAndGrade(blueprintString);
    if (!moduleMainBlueprint.name) {
      moduleMainBlueprint.name = lookupBlueprintKey(module.grp, blueprintName);
      moduleMainBlueprint.grade = blueprintGrade;
    }

    const blueprintFeaturesForGrade = getBlueprintFeaturesForGrade(module.grp, blueprintName, blueprintGrade);
    for (const blueprintFeatureName in blueprintFeaturesForGrade) {
      if (!module[ blueprintFeatureName ]) continue; // This particular feature, while part of the blueprint, is not applicable to this module


      // TODO: replace loop body with applyFeatureModifier() call;


      if (!moduleOriginalFeatureValues[ blueprintFeatureName ]) {
        moduleOriginalFeatureValues[ blueprintFeatureName ] = module[ blueprintFeatureName ]; // Capture the original base (=unmodified) value of this feature, for this module
      }

      const modification = Modifications.modifications[ blueprintFeatureName ];
      if (modification.type === 'object') {
        // Object-type modifications (e.g. damagedist) represent an overwrite value, completely replacing the original value
        // However, this feature is not represented in SLEF export for these modules(?), and therefore we omit pushing this info onto the modifiers array
      } else {
        const blueprintFeatureLabel = lookupBlueprintFeatureLabel(module.grp, blueprintFeatureName);

        const blueprintFeatureBestValue = getBestBlueprintFeatureValue(blueprintFeaturesForGrade[ blueprintFeatureName ], modification.higherbetter);
        const modifiedFeatureValue = getModifiedFeatureValue(blueprintFeatureName, moduleOriginalFeatureValues[ blueprintFeatureName ], blueprintFeatureBestValue, modification.method);

        modifiers.push({
          Label: blueprintFeatureLabel,
          Value: roundTo(modifiedFeatureValue, 6), // TODO: add rounding (either Integer or Float) to coriolis-data in Modifications.modifications
          OriginalValue: moduleOriginalFeatureValues[ blueprintFeatureName ],
          LessIsGood: modification.higherbetter ? 0 : 1,
        });
      }

    }
  }

  const engineeringObject = {
    // Engineer: null,
    // EngineerID: null,
    // BlueprintID: null, // TODO: should we add this property to coriolis-data?
    BlueprintName: moduleMainBlueprint.name,
    Level: moduleMainBlueprint.grade,
    Quality: 1,
  };

  const experimentalEffectKey = lookupExperimentalEffectKey(module.grp, experimentalEffect);
  if (experimentalEffectKey) {
    engineeringObject.ExperimentalEffect = experimentalEffectKey;
    engineeringObject.ExperimentalEffect_Localised = experimentalEffect; // TODO: this data has capitalization inconsistencies, fix in coriolis-data

    const experimentalEffectFeatures = Modifications.modifierActions[ experimentalEffectKey ];
    for (const experimentalEffectFeatureName in experimentalEffectFeatures) {
      if (!module[ experimentalEffectFeatureName ]) continue; // This particular feature, while part of the experimental effect, is not applicable to this module

      // TODO: replace loop body with applyFeatureModifier() call;

      if (!moduleOriginalFeatureValues[ experimentalEffectFeatureName ]) {
        moduleOriginalFeatureValues[ experimentalEffectFeatureName ] = module[ experimentalEffectFeatureName ]; // Capture the original base (=unmodified) value of this feature, for this module
      }

      const modification = Modifications.modifications[ experimentalEffectFeatureName ];
      if (modification.type === 'object') {
        // Object-type modifications (e.g. damagedist) represent an overwrite value, completely replacing the original value
        // However, this feature is not represented in SLEF export for these modules(?), and therefore we omit pushing this info onto the modifiers array
      } else {
        const blueprintFeatureLabel = lookupBlueprintFeatureLabel(module.grp, experimentalEffectFeatureName);

        const experimentalEffectFeatureValue = experimentalEffectFeatures[ experimentalEffectFeatureName ];
        const modifiedFeatureValue = getModifiedFeatureValue(experimentalEffectFeatureName, moduleOriginalFeatureValues[ experimentalEffectFeatureName ], experimentalEffectFeatureValue, modification.method);

        modifiers.push({
          Label: blueprintFeatureLabel,
          Value: roundTo(modifiedFeatureValue, 6), // TODO: add rounding (either Integer or Float) to coriolis-data in Modifications.modifications
          OriginalValue: moduleOriginalFeatureValues[ experimentalEffectFeatureName ],
          LessIsGood: modification.higherbetter ? 0 : 1,
        });
      }
    }
  }

  engineeringObject.Modifiers = modifiers; // Add modifiers last so we get the same element order as in the Journal's loadout event

  return engineeringObject;
}

// ---[ get SLEF module arrays ]-------------------------

/**
 * Get all core modules as an array
 * @param {string} ship
 * @param {string} lines
 * @param {object} shipData
 * @returns {(string|{Slot: string, Item: string, On: boolean, Priority: number})[]}
 */
function getCoreModules(ship, lines, shipData) {
  const slotToIndex = {arm: 0, pp: 1, thr: 2, fsd: 3, ls: 4, pd: 5, sen: 6, ft: 7};
  const coreModuleLines = getModuleLinesByType(lines, 'core');

  const coreModules = new Array(8).fill(null);
  for (let i = 1; i < coreModuleLines.length; i++) {
    const slot = getSlot(coreModuleLines[i]);
    const moduleName = getModuleName(coreModuleLines[i]);
    const [blueprints, experimentalEffect] = getEngineeringStrings(coreModuleLines[i]);

    if (slot === 'arm') {
      coreModules[ slotToIndex[slot] ] = getArmourModuleObject(ship, moduleName, blueprints, experimentalEffect);
    } else {
      coreModules[ slotToIndex[slot] ] = getCoreModuleObject(slot, moduleName, blueprints, experimentalEffect, shipData);
    }
  }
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
    const [blueprints, experimentalEffect] = getEngineeringStrings(weaponModuleLines[i]);

    slotsCount[slotSize]++;

    const weaponModule = getWeaponModuleObject(slot, slotsCount[slotSize], moduleName, blueprints, experimentalEffect);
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
    const [blueprints, experimentalEffect] = getEngineeringStrings(utilityModuleLines[i]);
    slotCount++;

    const utilityModule = getUtilityModuleObject(slot, slotCount, moduleName, blueprints, experimentalEffect);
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
    const [blueprints, experimentalEffect] = getEngineeringStrings(optionalModuleLines[i]);
    slotCount++;

    const optionalModule = getOptionalModuleObject(slot, slotSize, slotCount, moduleName, blueprints, experimentalEffect)
    if (optionalModule !== null) {
      optionalModules.push(optionalModule);
    }
  }

  return optionalModules;
}

function getStaticModules(ship) {
  const staticModules = [];

  staticModules.push(getVesselVoiceObject());
  staticModules.push(getShipCockpitObject(ship));
  staticModules.push(getCargoHatchObject());

  return staticModules;
}

function getAllModules(ship, lines, shipData) {
  const modules = [];

  modules.push(... getWeaponModules(lines));
  modules.push(... getUtilityModules(lines));
  modules.push(... getCoreModules(ship, lines, shipData));
  modules.push(... getOptionalModules(lines));
  modules.push(... getStaticModules(ship));

  return modules;
}

// ---[ public entrypoint functions ]-------------------------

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

  let ModulesValue = 0;
  for (module of modules) {
    ModulesValue += module.Value ?? 0;
  }

  const shipObject = {
    header: {appName: 'Coriolis', appVersion: '1.0', appURL: 'https://coriolis.io/'},
    data: {
      timestamp: new Date().toISOString(),
      event: 'Loadout',
      Ship: ship,
      ShipID: null,
      ShipName: shipName,
      ShipIdent: null,
      HullValue: lookupHullValue(ship),
      ModulesValue: ModulesValue,
      HullHealth: 1,
      UnladenMass: null,
      CargoCapacity: null,
      MaxJumpRange: null,
      FuelCapacity: {
        Main: null,
        Reserve: null,
      },
      Rebuy: null,
      Modules: modules,
    },
  };

  console.log('SUCCESS!');
  console.log(shipObject);

  return [shipObject];
}
