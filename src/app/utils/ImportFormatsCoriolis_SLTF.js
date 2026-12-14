import { Ships, Modules, Modifications } from 'coriolis-data/dist';

// ---[ SLTF sanity boundaries ]-------------------------

const SLTF_MAX_LINES = 200;
const SLTF_MAX_LINE_LENGTH = 250;

// ---[ generic helper functions ]-------------------------

/**
 * Unescape given escaped characters in a string
 * @param {string} str The string to unescape
 * @param {string} charactersToUnescape The characters to unescape
 * @returns {string} The unescaped string
 */
function unescape(str, charactersToUnescape) {
  charactersToUnescape = charactersToUnescape || '';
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
 * @returns {{string}[]} The string split into an array of strings
 */
function splitByUnescapedDelimiterAndTrim(str, delimiter) {
  let start = 0;
  let backslashes = 0;

  const result = [];
  for (let i = 0; i < str.length; i++) {
    if (str[i] === '\\') {
      backslashes++;
    } else {
      if (str[i] === delimiter && backslashes % 2 === 0) { // delimiter, preceded by an even number of consecutive backslashes
        result.push(str.slice(start, i));
        start = i + 1;
      }
      backslashes = 0;
    }
  }
  result.push(str.slice(start)); // add any remaining elements

  return result.map(segment => segment.trim());
}

/**
 * Round a number to the given number of decimal places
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
 * Check if a property exists on an object, and has a non-null value
 * @param {Object} object The object to check on
 * @param {string} property The property to check for
 * @returns {boolean} True if the property exists and is not null
 */
function hasNonNullProperty(object, property) {
  return (Object.hasOwn(object || {}, property) && object[property] !== undefined && object[property] !== null);
}

// ---[ lookup constants ]-------------------------

/**
 * An array that lists each feature that needs to be represented/displayed as a percentage value, rather than a decimal value
 * @type {string[]}
 */
const FEATURES_REQUIRING_MULTIPLIER = [
  'hullboost', 'explres', 'kinres', 'thermres', 'causres',
];

/**
 * An array that lists each feature that needs to be represented/displayed as an integer value, rather than a float value
 * @type {string[]}
 */
const FEATURES_REQUIRING_INTEGER_VALUE = [
  'ammo', 'clip', 'modules',
];

// ---[ lookup functions ]-------------------------

/**
 * Find the fdShipKey for a given ship
 * @param {string} ship
 * @returns {string|null}
 */
function lookupFdShipKey(ship) {
  ship = ship.toLowerCase();
  for (const shipKey of Object.keys(Ships)) {
    if (shipKey.toLowerCase() === ship) {
      if (!hasNonNullProperty(Ships[ shipKey ], 'fdShipKey')) {
        throw new Error('Could not find fdShipKey for ship "' + ship + '"');
      }

      return Ships[ shipKey ].fdShipKey;
    }
  }

  throw new Error('Could not find ship "' + ship + '"');
}

/**
 * Lookup the internal slots for a given ship
 * @param {string} ship
 * @returns {Array|null}
 */
function lookupOptionalInternalSlotsForShip(ship) {
  ship = ship.toLowerCase();
  for (const shipKey of Object.keys(Ships)) {
    if (shipKey.toLowerCase() === ship) {
      if (!hasNonNullProperty(Ships[ shipKey ], 'slots') || !hasNonNullProperty(Ships[ shipKey ].slots, 'internal')) {
        throw new Error('Could not find internal slots for ship "' + ship + '"');
      }
      return Ships[ shipKey ].slots.internal;
    }
  }

  throw new Error('Could not find ship "' + ship + '"');
}

/**
 * Get the fdev key for a blueprint
 * @param {string} moduleGroup
 * @param {string} blueprintName
 * @returns {{string}|null}
 */
function lookupBlueprintKey(moduleGroup, blueprintName) {
  if (blueprintName === null) return null;
  if (!hasNonNullProperty(Modifications.modules, moduleGroup)) return null;
  if (!hasNonNullProperty(Modifications.modules[ moduleGroup ], 'blueprints')) return null;

  blueprintName = blueprintName.toLowerCase();
  for (const blueprint of Object.keys(Modifications.modules[ moduleGroup ].blueprints)) {
    if (!hasNonNullProperty(Modifications.blueprints[ blueprint ], 'name')) {
      throw new Error('Could not find name for blueprint "' + blueprint + '"');
    }

    if (Modifications.blueprints[ blueprint ].name.toLowerCase() === blueprintName) {
      if (!hasNonNullProperty(Modifications.blueprints[ blueprint ], 'fdname')) {
        throw new Error('Could not find fdname for blueprint "' + blueprint + '"');
      }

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
  if (!hasNonNullProperty(Modifications.modules, moduleGroup)) return null;
  if (!hasNonNullProperty(Modifications.modules[ moduleGroup ], 'modifications')) return null;

  blueprintFeatureName = blueprintFeatureName.toLowerCase();
  for (const moduleModification of Modifications.modules[ moduleGroup ].modifications) {
    if (!hasNonNullProperty(moduleModification, 'feature')) {
      throw new Error('Could not find experimental effect "' + blueprintFeatureName + '"');
    }

    if (moduleModification.feature.toLowerCase() === blueprintFeatureName) {
      if (!hasNonNullProperty(moduleModification, 'fdName')) {
        throw new Error('Could not find fdName for blueprint feature "' + blueprintFeatureName + '"');
      }

      return moduleModification.fdName;
    }
  }
  return null;
}

/**
 * Get the fdev key for an experimental effect
 * @param {string} moduleGroup
 * @param {string} experimentalEffectName
 * @returns {string|null}
 */
function lookupExperimentalEffectKey(moduleGroup, experimentalEffectName) {
  if (experimentalEffectName === null) return null;
  if (!hasNonNullProperty(Modifications.modules, moduleGroup)) return null;
  if (!hasNonNullProperty(Modifications.modules[ moduleGroup ], 'specials')) return null;

  experimentalEffectName = experimentalEffectName.toLowerCase();
  for (const special of Modifications.modules[ moduleGroup ].specials) {
    if (!hasNonNullProperty(Modifications.specials, special)) {
      throw new Error('Could not find experimental effect "' + experimentalEffectName + '"');
    }

    if (Modifications.specials[ special ].name.toLowerCase() === experimentalEffectName) {
      if (!hasNonNullProperty(Modifications.specials[ special ], 'edname')) {
        throw new Error('Could not find edname for experimental effect feature "' + experimentalEffectName + '"');
      }

      return Modifications.specials[ special ].edname;
    }
  }
  return null;
}

// ---[ SLTF line functions ]-------------------------

/**
 * Checks whether the first line begins with an SLTF version signature
 * @param {string[]} lines Lines to inspect
 * @returns {boolean} True if the first line matches the signature pattern, false otherwise
 */
function checkSltfSignature(lines) {
  return (lines.length > 0 && lines[0].match(/^SLTF\/\d\.\d+$/) !== null);
}

/**
 * Converts raw text into normalized, non-empty lines. Removes a BOM at the beginning of the string, converts CRLF and CR, line endings to LF,
 * collapses consecutive whitespace, trims each line, drops lines that become empty, and lowercases each line
 * @param {string} importString Text to split and normalize
 * @returns {string[]} Normalized, non-empty lines
 */
function getPlainTextLines(importString) {
  return importString.replace(/^\uFEFF/, '') // drop BOM from the start of the string
    .replace(/\r\n?/g, '\n')// normalize line endings
    .split('\n')
    .map(line => line.replace(/\s+/g, ' ').trim().toLowerCase()) // collapse consecutive whitespace, trim, and lowercase
    .filter(line => line !== ''); // drop empty lines
}

/**
 * Normalizes an imported SLTF string and checks its size, line count, signature, line lengths, and remaining disallowed control characters
 * @param {string} importString The raw SLTF text to validate and normalize
 * @returns {string[]} The normalized, non-empty lines
 * @throws {TypeError} If importString is not a string
 * @throws {Error} If a configured limit is exceeded, the signature is missing, or a control character is found
 */
function normalizeAndValidateLines(importString) {
  const maxLength = SLTF_MAX_LINES * SLTF_MAX_LINE_LENGTH;

  if (typeof importString !== 'string') {
    throw new TypeError('SLTF input must be a string');
  }

  if (importString.length > maxLength) {
    throw new Error('SLTF input exceeds the ' + maxLength + '-character limit');
  }

  const lines = getPlainTextLines(importString);
  if (lines.length > SLTF_MAX_LINES) {
    throw new Error('SLTF input exceeds the ' + SLTF_MAX_LINES + '-line limit');
  }

  if (!checkSltfSignature(lines)) {
    throw new Error('SLTF signature not found');
  }

  for (let i = 0; i < lines.length; i++) {
    if (lines[i].length > SLTF_MAX_LINE_LENGTH) {
      throw new Error('SLTF line ' + (i + 1) + ' exceeds the ' + SLTF_MAX_LINE_LENGTH + '-character limit');
    }

    if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(lines[i])) { // Reject control characters other than tab; tabs are treated as ordinary whitespace
      throw new Error('SLTF line ' + (i + 1) + ' contains disallowed control character(s)');
    }
  }

  return lines;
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

/**
 * Get a module of a certain type
 * @param {{string}[]} lines
 * @param {string} type
 * @returns {{string}[]}
 */
function getModuleLinesByType(lines, type) {
  const blockStartRegEx = new RegExp('\^\s*\\[\s*' + RegExp.escape(type) + '\s*\]\s*$');
  const blockEndRegEx = new RegExp('\^\s*\\[\s*[a-z]+\s*\]\s*$');

  let modulesBlockStart = 0;
  let modulesBlockEnd = 0;
  for (let i = 2; i < lines.length; i++) { // first two lines are SLTF signature, and ship type + ship name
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
  const matches = line.match(/ship \| ([^<]+)/); // we don't take escaped < into account, but that is fine for ship types
  if (!matches) {
    throw new Error('Could not find ship type in line "' + line + '"');
  }
  return matches[1].trim();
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
 * @param {{string}[]} lines
 * @returns {[string, string, Object]}
 */
function getShip(lines) {
  const shipType = getShipType(lines[1]);
  const shipName = getShipName(lines[1]);

  for (const ship of Object.keys(Ships)) {
    const name = Ships[ ship ]?.properties?.name;
    if (name && name.toLowerCase() === shipType) {
      return [
        ship.toLowerCase(), // The Elite: Dangerous name for this ship model, in lower case
        shipName,
        Ships[ ship ],
      ];
    }
  }

  throw new Error('Could not find ship of type "' + shipType + '"');
}

/**
 * Get the slot type
 * @param {string} line
 * @returns {string|null}
 */
function getSlot(line) {
  const match = line.match(/^([a-z0-9]+)\s*\|/i);
  if (match !== null) {
    return match[1].toLowerCase();
  }
  return null;
}

/**
 * Get the ukName for a module
 * @param {string} line
 * @returns {string|null}
 */
function getModuleName(line) {
  const match = line.match(/^[a-z0-9]+\s*\|([^<]+)/i);
  if (match !== null) {
    return match[1].trim().toLowerCase();
  }
  return null;
}

/**
 * Get the type (i.e. Standard, Military, Limpet, etc.) and size for an optional internal slot
 * @param {number|Object} shipSlot
 * @returns {Array} Slot type, slot size
 */
function getShipOptionalInternalSlot(shipSlot){
  if (typeof shipSlot === 'number') { // the 'standard' ship slots
    return ['Slot', shipSlot];
  }

  return [shipSlot.name, shipSlot.class];
}

// ---[ Engineering functions ]-------------------------

/**
 * Get the blueprint string(s), and the experimental effect string from a line
 * @param {string} line
 * @returns {Array} An array of blueprint strings, and the experimental effect string
 */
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

/**
 * Split the name + grade string for a blueprint into its name, and its grade
 * @param {string} blueprintString
 * @returns {Array} the name, and the grade
 */
function getBlueprintNameAndGrade(blueprintString) {
  const blueprintNameMatch = blueprintString.match(/^\s*(.+)\s+G\d$/);
  const blueprintName = blueprintNameMatch !== null ? blueprintNameMatch[1].toLowerCase() : null;

  const blueprintGradeMatch = blueprintString.match(/^.+\s+G(\d)$/);
  const blueprintGrade = blueprintGradeMatch !== null ? Number(blueprintGradeMatch[1]) : null;

  return [blueprintName, blueprintGrade];
}

/**
 * Get the features for the given blueprint, at the given grade
 * @param {string} moduleGroup
 * @param {string} blueprintName
 * @param {number} blueprintGrade
 * @returns {Array} an array of features
 */
function getBlueprintFeaturesForGrade(moduleGroup, blueprintName, blueprintGrade) {
  blueprintName = blueprintName.toLowerCase();
  const blueprintsAvailableForModule = Object.keys(Modifications.modules[ moduleGroup ].blueprints);

  for (const blueprintForModule of blueprintsAvailableForModule) {
    if (!hasNonNullProperty(Modifications.blueprints, blueprintForModule)) {
      throw new Error('Could not find modifications for blueprint "' + blueprintForModule + '"');
    }
    if (!hasNonNullProperty(Modifications.blueprints[ blueprintForModule ], 'name')) {
      throw new Error('Could not find name for blueprint "' + blueprintForModule + '"');
    }

    if (Modifications.blueprints[ blueprintForModule ].name.toLowerCase() === blueprintName) {
      if (!hasNonNullProperty(Modifications.blueprints[ blueprintForModule ], 'grades')) {
        throw new Error('Blueprint grades not defined for blueprint "' + blueprintForModule + '"');
      }
      if (!hasNonNullProperty(Modifications.blueprints[ blueprintForModule ].grades, blueprintGrade)) {
        throw new Error('Blueprint grade "' + blueprintGrade + '" not defined for blueprint "' + blueprintForModule + '"');
      }
      if (!hasNonNullProperty(Modifications.blueprints[ blueprintForModule ].grades[blueprintGrade], 'features')) {
        throw new Error('No features defined for blueprint "' + blueprintForModule + '" at grade "' + blueprintGrade + '"');
      }

      return Modifications.blueprints[ blueprintForModule ].grades[blueprintGrade].features;
    }
  }

  return null;
}

/**
 * Get the best value for a feature
 * @param {Array} blueprintFeatureValues
 * @param {boolean} higherIsBetter
 * @returns {number}
 */
function getBestBlueprintFeatureValue(blueprintFeatureValues, higherIsBetter) {
  return [...blueprintFeatureValues].sort((a, b) => higherIsBetter ? b - a : a - b)[0];
}

/**
 * Adds applicable feature modifications to the modifiers array
 * @param {string} featureName Feature name
 * @param {number} featureCurrentValue Map for the module original feature values
 * @param {number} featureModificationValue The target value for a feature
 * @returns {number|null}
 */
function getModifiedFeatureValue(featureName, featureCurrentValue, featureModificationValue) {
  if (!hasNonNullProperty(Modifications.modifications, featureName)) {
    throw new Error('Could not find modifications for feature "' + featureName + '"');
  }

  const modification = Modifications.modifications[ featureName ];
  if (modification.method === 'overwrite') {
    // overwrite method modifications completely replace the original value. However, this feature is NOT represented in SLEF export
    // for these modules, and therefore we do not push modification with method overwrite to the modifiers.
    return null;
  }

  if (modification.method === 'multiplicative') {
    return featureCurrentValue + featureCurrentValue * featureModificationValue;
  }

  if (featureName === 'explres' || featureName === 'kinres' || featureName === 'thermres' || featureName === 'causres') {
    // Resistance modification have a method === 'additive', but '...res' features use a separate formula
    return featureCurrentValue + (1 - featureCurrentValue) * featureModificationValue;
  }

  if (modification.method === 'additive') {
    return featureCurrentValue + featureModificationValue;
  }

  console.warn('Found unknown modification method "' + modification.method + '"');
  return null;
}

/**
 * Applies the blueprints to the module, in order, and works out the modified feature values. The first blueprint sets the main blueprint
 * @param {Object} module - Module data. Read only, never modified
 * @param {string[]} blueprints - Blueprint strings, applied in order
 * @returns {Array} [moduleMainBlueprint, moduleOriginalFeatureValues, modifiedFeatureValues] the first blueprint, original value for each affected feature, and the modified value for each affected feature
 */
function applyBlueprints(module, blueprints) {
  const moduleMainBlueprint = {};
  const moduleOriginalFeatureValues = {};
  const modifiedFeatureValues = {};

  for (const blueprintString of blueprints) {
    const [blueprintName, blueprintGrade] = getBlueprintNameAndGrade(blueprintString);
    if (!moduleMainBlueprint.name) { // The 'main' blueprint is simply the first blueprint we can find a name for TODO: check this assumption
      moduleMainBlueprint.name = lookupBlueprintKey(module.grp, blueprintName);
      moduleMainBlueprint.grade = blueprintGrade;
    }

    const blueprintFeaturesForGrade = getBlueprintFeaturesForGrade(module.grp, blueprintName, blueprintGrade);
    if (!blueprintFeaturesForGrade) {
      continue;
    }

    for (const blueprintFeatureName of Object.keys(blueprintFeaturesForGrade)) {
      if (!hasNonNullProperty(module, blueprintFeatureName)) continue; // This particular feature, while part of the blueprint, is not applicable to this module

      if (!hasNonNullProperty(moduleOriginalFeatureValues, blueprintFeatureName)) {
        moduleOriginalFeatureValues[ blueprintFeatureName ] = module[ blueprintFeatureName ];
      }

      const modification = Modifications.modifications[ blueprintFeatureName ];
      const blueprintFeatureBestValue = getBestBlueprintFeatureValue(blueprintFeaturesForGrade[ blueprintFeatureName ], modification.higherbetter);
      const moduleOriginalFeatureValue = modifiedFeatureValues[ blueprintFeatureName ] ?? moduleOriginalFeatureValues[ blueprintFeatureName ];
      const blueprintModifier = getModifiedFeatureValue(blueprintFeatureName, moduleOriginalFeatureValue, blueprintFeatureBestValue);

      if (blueprintModifier !== null) {
        modifiedFeatureValues[ blueprintFeatureName ] = blueprintModifier;
      }
    }
  }

  return [moduleMainBlueprint, moduleOriginalFeatureValues, modifiedFeatureValues];
}

/**
 * Applies the experimental effect, if any, on top of the feature values modified by the blueprints
 * @param {Object} module Module data
 * @param {string} experimentalEffect Experimental effect name
 * @param {Object} originalFeatureValues Original feature values from applyBlueprints
 * @param {Object} modifiedValues Modified feature values from applyBlueprints
 * @returns {Array} [experimentalEffectKey, moduleOriginalFeatureValues, modifiedFeatureValues] the resolved effect key, or null if none applies, the updated copy of the original values, and the updated copy of the modified values
 */
 function applyExperimentalEffect(module, experimentalEffect, originalFeatureValues, modifiedValues) {
  // Work on copies so we don't change the caller's objects
  const moduleOriginalFeatureValues = { ...originalFeatureValues };
  const modifiedFeatureValues = { ...modifiedValues };

  const experimentalEffectKey = lookupExperimentalEffectKey(module.grp, experimentalEffect);
  if (experimentalEffectKey) {
    const experimentalEffectFeatures = Modifications.modifierActions[ experimentalEffectKey ];
    for (const experimentalEffectFeatureName of Object.keys(experimentalEffectFeatures)) {
      if (!hasNonNullProperty(module, experimentalEffectFeatureName)) continue; // This particular feature, while part of the experimental effect, is not applicable to this module

      if (!hasNonNullProperty(moduleOriginalFeatureValues, experimentalEffectFeatureName)) {
        moduleOriginalFeatureValues[ experimentalEffectFeatureName ] = module[ experimentalEffectFeatureName ];
      }

      const moduleOriginalFeatureValue = modifiedFeatureValues[ experimentalEffectFeatureName ] ?? moduleOriginalFeatureValues[ experimentalEffectFeatureName ];
      const experimentalEffectFeatureValue = experimentalEffectFeatures[ experimentalEffectFeatureName ];
      const experimentalEffectModifier = getModifiedFeatureValue(experimentalEffectFeatureName, moduleOriginalFeatureValue, experimentalEffectFeatureValue);
      if (experimentalEffectModifier !== null) {
        modifiedFeatureValues[ experimentalEffectFeatureName ] = experimentalEffectModifier;
      }
    }
  }

  return [experimentalEffectKey, moduleOriginalFeatureValues, modifiedFeatureValues];
}

// ---[ get SLEF objects functions ]-------------------------

/**
 * Get the armour module object
 * @param {string} ship
 * @param {string} armourName
 * @param {{string}[]} blueprints
 * @param {string} experimentalEffect
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number, Engineering?: Object}}
 */
function getArmourModuleObject(ship, armourName, blueprints, experimentalEffect) {
  armourName = armourName.toLowerCase();
  const fdShipKey = lookupFdShipKey(ship).toLowerCase();

  const modules = Modules.standard.bh;
  for (let i = 0; i < modules.length; i++) {
    const modulePreEngineered = modules[i].preEngineered ? ' (Pre-Engineered)' : '';
    const moduleArmour = (modules[i].name + modulePreEngineered).toLowerCase();

    if (modules[i].ship.toLowerCase() === fdShipKey && moduleArmour === armourName) {
      const module = {
        Slot: 'Armour',
        Item: modules[i].symbol.toLowerCase(), // Journal Loadout event JSON has this in lower case for some reason
        On: true,
        Priority: 0,
      };

      const engineeringObject = getEngineeringObject(modules[i], blueprints, experimentalEffect);
      if (engineeringObject) {
        module.Engineering = engineeringObject;
      }

      return module;
    }
  }

  return getDefaultArmourModuleObject(fdShipKey);
}

/**
 * Get the default armour module for a ship
 * @param {string} fdShipKey
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number}}
 */
function getDefaultArmourModuleObject(fdShipKey) {
  const modules = Modules.standard.bh;
  for (let i = 0; i < modules.length; i++) {
    if (modules[i].ship.toLowerCase() === fdShipKey && modules[i].cost === 0) {
      return {
        Slot: 'Armour',
        Item: modules[i].symbol.toLowerCase(), // Journal Loadout event json has this in lower case for some reason
        On: true,
        Priority: 0,
      };
    }
  }
  throw new Error('Could not find default armour module for ship "' + ship + '"');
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
  };
}

/**
 * Get the (static) Planetary Approach Suite module object
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number}}
 */
function getPlanetaryApproachSuite() {
  return {
    Slot: 'PlanetaryApproachSuite',
    Item: 'int_planetapproachsuite_advanced',
    On: true,
    Priority: 0,
  };
}

/**
 * Get a core module object
 * @param {string} slot
 * @param {string} moduleName
 * @param {{string}[]} blueprints
 * @param {string} experimentalEffect
 * @param {Object} shipData
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number, Engineering?: Object}}
 */
function getCoreModuleObject(slot, moduleName, blueprints, experimentalEffect, shipData) {
  const slotToGroup = {pp: 'pp', thr: 't', fsd: 'fsd', ls: 'ls', pd: 'pd', sen: 's', ft: 'ft'};
  const slotToSlotName = {pp: 'PowerPlant', thr: 'MainEngines', fsd: 'FrameShiftDrive', ls: 'LifeSupport', pd: 'PowerDistributor', sen: 'Radar', ft: 'FuelTank'};

  if (slotToGroup[slot] === undefined) {
    throw new Error('Encountered unknown core module slot "' + slot + '"');
  }

  const modules = Modules.standard[ slotToGroup[slot] ];
  for (let i = 0; i < modules.length; i++) {
    const preEngineered = modules[i].preEngineered ? ' (Pre-Engineered)' : '';
    const classRatingName = (modules[i].class + modules[i].rating + ' ' + modules[i].ukName + preEngineered).toLowerCase();
    if (classRatingName === moduleName) {
      const module = {
        Slot: slotToSlotName[slot],
        Item: modules[i].symbol.toLowerCase(), // Journal Loadout event json has this in lower case for some reason
        On: true,
        Priority: 0,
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
 * @param {Object} shipData
 * @param {string} slot
 * @param {string} moduleGroup
 * @param {string} slotName
 * @returns {Object}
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
      };
    }
  }

  throw new Error('Could not find default "' + slotName + '" module for ship "' + shipData.properties.name + '"');
}

/**
 * Get a weapon module object for a certain slot
 * @param {string} slotSize
 * @param {number} slotSizeCount
 * @param {string} moduleName
 * @param {{string}[]} blueprints
 * @param {string} experimentalEffect
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number, Engineering?: Object}|null}
 */
function getWeaponModuleObject(slotSize, slotSizeCount, moduleName, blueprints, experimentalEffect) {
  const mountToMount = {F: 'Fixed', G: 'Gimballed', T: 'Turreted'};
  const slotToSlot = {h: 'Huge', l: 'Large', m: 'Medium', s: 'Small'};

  const moduleGroups = Modules.hardpoints;
  for (const grp of Object.keys(moduleGroups)) {
    const modules = moduleGroups[grp];
    for (let i = 0; i < modules.length; i++) {
      if (modules[i].class === 0) continue; // Skip utility modules

      if (mountToMount[ modules[i].mount ] === undefined) {
        throw new Error('Could not find correct mount for mount "' + modules[i].mount + '"');
      }

      const mount = modules[i].mount ? ' [' + mountToMount[ modules[i].mount ] + ']' : '';
      const preEngineered = modules[i].preEngineered ? ' (Pre-Engineered)' : '';
      const classRatingNameMount = (modules[i].class + modules[i].rating + ' ' + modules[i].ukName + mount + preEngineered).toLowerCase();

      if (classRatingNameMount === moduleName) {
        const module = {
          Slot: slotToSlot[slotSize] + 'Hardpoint' + slotSizeCount,
          Item: modules[i].symbol.toLowerCase(), // Journal Loadout event JSON has this in lower case for some reason
          On: true,
          Priority: 0,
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
 * Get a utility module object for a certain slot
 * @param {number} slotCount
 * @param {string} moduleName
 * @param {{string}[]} blueprints
 * @param {string} experimentalEffect
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number, Engineering?: Object}|null}
 */
function getUtilityModuleObject(slotCount, moduleName, blueprints, experimentalEffect) {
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
 * Get an optional internal module object for a certain slot
 * @param {string} slotType
 * @param {string} slotSize
 * @param {number} slotCount
 * @param {string} moduleName
 * @param {{string}[]} blueprints
 * @param {string} experimentalEffect
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number, Engineering?: Object}|null}
 */
function getOptionalModuleObject(slotType, slotSize, slotCount, moduleName, blueprints, experimentalEffect) {
  const moduleGroups = Modules.internal;

  for (const grp of Object.keys(moduleGroups)) {
    const modules = moduleGroups[grp];
    for (let i = 0; i < modules.length; i++) {

      const preEngineered = modules[i].preEngineered ? ' (Pre-Engineered)' : '';
      const classRatingName = (modules[i].class + modules[i].rating + ' ' + modules[i].ukName + preEngineered).toLowerCase();
      if (classRatingName === moduleName) {
        const module = {
          Slot: slotType + String(slotCount).padStart(2, '0') + (slotType === 'Slot' ? '_Size' + slotSize : ''),
          Item: modules[i].symbol.toLowerCase(), // Journal Loadout event JSON has this in lower case for some reason
          On: true,
          Priority: 0,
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
 * Get the engineering information object for a given module, if any
 * @param module
 * @param blueprints
 * @param experimentalEffect
 * @returns {{Object}|null}
 */
function getEngineeringObject(module, blueprints, experimentalEffect) {
  if (!Array.isArray(blueprints) || blueprints.length === 0) return null;

  const [moduleMainBlueprint, blueprintOriginalValues, blueprintModifiedValues] = applyBlueprints(module, blueprints);

  const [experimentalEffectKey, moduleOriginalFeatureValues, modifiedFeatureValues] = applyExperimentalEffect(module, experimentalEffect, blueprintOriginalValues, blueprintModifiedValues);

  const engineeringObject = {
    // BlueprintID: null, // TODO: should we add this property to coriolis-data?
    BlueprintName: moduleMainBlueprint.name,
    Level: moduleMainBlueprint.grade,
    Quality: 1,
  };

  if (experimentalEffectKey) {
    engineeringObject.ExperimentalEffect = experimentalEffectKey;
  }

  // Pack modifiers into objects
  engineeringObject.Modifiers = []; // Add modifiers last so we get the same element order as in the Journal's loadout event
  for (const featureName of Object.keys(modifiedFeatureValues)) {
    const multiplier = FEATURES_REQUIRING_MULTIPLIER.includes(featureName) ? 100 : 1; // Some features are represented as percentage values, instead of decimal values
    const decimalPlaces = FEATURES_REQUIRING_INTEGER_VALUE.includes(featureName) ? 0 : 6;

    engineeringObject.Modifiers.push({
      Label: lookupBlueprintFeatureLabel(module.grp, featureName),
      Value: roundTo(modifiedFeatureValues[ featureName ] * multiplier, decimalPlaces),
      OriginalValue: roundTo(moduleOriginalFeatureValues[ featureName ] * multiplier, decimalPlaces),
      LessIsGood: Modifications.modifications[ featureName ].higherbetter ? 0 : 1,
    });
  }

  return engineeringObject;
}

// ---[ get SLEF module arrays ]-------------------------

/**
 * Get all core modules as an array
 * @param {string} ship
 * @param {Array} lines
 * @param {Object} shipData
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number, Engineering?: Object}[]}
 */
function getCoreModules(ship, lines, shipData) {
  const slotToIndex = {arm: 0, pp: 1, thr: 2, fsd: 3, ls: 4, pd: 5, sen: 6, ft: 7};
  const coreModuleLines = getModuleLinesByType(lines, 'core');

  const coreModules = new Array(slotToIndex.length).fill(null);
  for (let i = 1; i < coreModuleLines.length; i++) {
    const slot = getSlot(coreModuleLines[i]);
    const moduleName = getModuleName(coreModuleLines[i]);
    const [blueprints, experimentalEffect] = getEngineeringStrings(coreModuleLines[i]);

    if (slot === null || slotToIndex[slot] === undefined) {
      throw new Error('Found unknown core slot "' + slot + '"');
    }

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
 * @param {Array} lines
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number, Engineering?: Object}[]}
 */
function getWeaponModules(lines) {
  const slotsCount = {h: 0, l: 0, m: 0, s: 0};
  const weaponModuleLines = getModuleLinesByType(lines, 'hardpoints');

  const weaponModules = [];
  for (let i = 1; i < weaponModuleLines.length; i++) {
    const slotSize = getSlot(weaponModuleLines[i]); // the name of a weapon slot is its size designator
    const moduleName= getModuleName(weaponModuleLines[i]);
    const [blueprints, experimentalEffect] = getEngineeringStrings(weaponModuleLines[i]);

    slotsCount[slotSize]++;

    const weaponModule = getWeaponModuleObject(slotSize, slotsCount[slotSize], moduleName, blueprints, experimentalEffect);
    if (weaponModule !== null) {
      weaponModules.push(weaponModule);
    }
  }

  return weaponModules;
}

/**
 * Get all the defined utility module objects
 * @param {Array} lines
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number, Engineering?: Object}[]}
 */
 function getUtilityModules(lines) {
  const utilityModuleLines = getModuleLinesByType(lines, 'utility');

  let slotCount = 0;
  const utilityModules = [];
  for (let i = 1; i < utilityModuleLines.length; i++) {
    const moduleName= getModuleName(utilityModuleLines[i]);
    const [blueprints, experimentalEffect] = getEngineeringStrings(utilityModuleLines[i]);
    slotCount++;

    const utilityModule = getUtilityModuleObject(slotCount, moduleName, blueprints, experimentalEffect);
    if (utilityModule !== null) {
      utilityModules.push(utilityModule);
    }
  }

  return utilityModules;
}

/**
 * Get all the optional internal module objects
 * @param {string} ship
 * @param {Array} lines
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number, Engineering?: Object}[]}
 */
function getOptionalModules(ship,  lines) {
  const optionalModuleLines = getModuleLinesByType(lines, 'optional');
  const optionalInternalSlots = structuredClone(lookupOptionalInternalSlotsForShip(ship));

  const slotsCount = {};
  const optionalModules = [];
  for (let i = 1; i < optionalModuleLines.length; i++) {
    const slot = getSlot(optionalModuleLines[i]);
    const slotSize = slot.slice(1);
    const moduleName= getModuleName(optionalModuleLines[i]);
    const [blueprints, experimentalEffect] = getEngineeringStrings(optionalModuleLines[i]);

    let shipSlotType, shipSlotSize = null;
    do {
      const shipSlot = optionalInternalSlots.shift();
      if (shipSlot === undefined) {
        console.warn('No suitable internal slot remains for size "' + slotSize + '"');
        break;
      }
      [shipSlotType, shipSlotSize] = getShipOptionalInternalSlot(shipSlot);
    }
    while (shipSlotSize > slotSize); // Skip any ship slots, that have not been defined in the SLTF data

    slotsCount[shipSlotType] = (slotsCount[shipSlotType] || 0) + 1;

    const optionalModule = getOptionalModuleObject(shipSlotType, slotSize, slotsCount[shipSlotType], moduleName, blueprints, experimentalEffect);
    if (optionalModule !== null) {
      optionalModules.push(optionalModule);
    }
  }

  return optionalModules;
}

/**
 * Get all the static module objects
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number}[]}
 */
function getStaticModules() {
  const staticModules = [];

  staticModules.push(getPlanetaryApproachSuite());
  staticModules.push(getCargoHatchObject());

  return staticModules;
}

/**
 * Get all the modules for the given ship, defined by the given lines, based on the given shipData
 * @param {string} ship
 * @param {{string}[]} lines
 * @param {Object} shipData
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number, Engineering?: Object}[]}
 */
function getAllModules(ship, lines, shipData) {
  const modules = [];

  modules.push(... getWeaponModules(lines));
  modules.push(... getUtilityModules(lines));
  modules.push(... getCoreModules(ship, lines, shipData));
  modules.push(... getOptionalModules(ship, lines));
  modules.push(... getStaticModules());

  return modules;
}

// ---[ public entrypoint functions ]-------------------------

/**
 * Test if importString matches our own Coriolis.io single ship export JSON format signature
 * @param importString the plain-text string to check for a signature match
 * @returns {boolean} true if importString matches the signature, false otherwise
 */
export function isSltfFormat(importString) {
  const lines = getPlainTextLines(importString || '');

  return checkSltfSignature(lines);
}

/**
 * Transform a Coriolis SLTF plain-text format ship layout into an SLEF JSON object
 * @param  {string} importString The plain-text string in SLTF format
 * @return {Object} the SLEF object wrapped in an array
 */
export function getSlefFromSltfFormat(importString) {
  const lines = normalizeAndValidateLines(importString);
  const [ship, shipName, shipData] = getShip(lines);
  const modules = getAllModules(ship, lines, shipData);

  const shipObject = {
    header: {appName: 'Coriolis', appVersion: '1.0', appURL: 'https://coriolis.io/', appCustomProperties: {importMethod: 'Auto generated from SLTF'}},
    data: {
      Ship: ship,
      ShipName: shipName,
      Modules: modules,
    },
  };

  console.log('SUCCESS!');
  console.log(shipObject);

  return [shipObject];
}
