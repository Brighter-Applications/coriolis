import { Ships, Modules, Modifications } from 'coriolis-data/dist';

// ---[ SLTF sanity boundaries ]-------------------------

const SLTF_MAX_LINES = 100;
const SLTF_MAX_LINE_LENGTH = 250;

// ---[ generic helper functions ]-------------------------

/**
 * Unescape given escaped characters in a string
 * @param {string} str The string to unescape
 * @param {string} charactersToUnescape The characters to unescape
 * @returns {string} The unescaped string
 */
function unescape(str, charactersToUnescape) {
  charactersToUnescape = (charactersToUnescape || '') + '\\';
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
 * @param {string} delimiter The (single) character to split upon. Note the backslash is NOT a valid delimiter for this function
 * @returns {string[]} The string split into an array of strings, with the delimiter unescaped in the result strings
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

  return result.map(segment => unescape(segment.trim(), delimiter));
}

/**
 * Round a number to the given number of decimal places
 * @param {number|null} number The number to round
 * @param {number} decimalPlaces The number of decimal places
 * @returns {number|null} The rounded number
 */
function roundTo(number, decimalPlaces) {
  if (number === undefined || number === null) return null;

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
const FEATURES_REQUIRING_MULTIPLIER = [ // TODO: this list might contain ambiguous keys; change to unique keys (and figure out which unique key candidates we have).
  'causres', 'explres', 'hullboost', 'kinres', 'optmul', 'range', 'thermres',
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
 * @param {string} ship The (lowercase) ship
 * @returns {string} The (lowercase) fdShipKey
 */
function lookupFdShipKey(ship) {
  for (const shipKey of Object.keys(Ships)) {
    if (shipKey.toLowerCase() === ship) {
      if (!Ships[ shipKey ]?.fdShipKey) {
        throw new Error('Could not find fdShipKey for ship "' + ship + '"');
      }

      return Ships[ shipKey ].fdShipKey.toLowerCase();
    }
  }

  throw new Error('Could not find ship "' + ship + '"');
}

/**
 * Lookup the slots of a given type for a given ship
 * @param {string} ship The (lowercase) ship
 * @param {string} type The module type (i.e. 'core', etc.)
 * @returns {Array}
 */
function lookupSlotsForShip(ship, type) {
  const typeToType = {core: 'standard', hardpoints: 'hardpoints', utility: 'hardpoints', optional: 'internal'};
  const typeToName = {core: 'Core', hardpoints: 'Hardpoint', utility: 'Utility', optional: 'Optional Internal'};

  for (const shipKey of Object.keys(Ships)) {
    if (shipKey.toLowerCase() === ship) {
      if (!Ships[ shipKey ]?.slots?.[ typeToType[type] ]) {
        throw new Error('Could not find ' + typeToName[type] + ' slots for ship "' + ship + '"');
      }

      if (type === 'hardpoints') {
        return Ships[ shipKey ].slots[ typeToType[type] ].filter(element => (typeof element === 'number' ? element : element.class) > 0);
      }

      if (type === 'utility') {
        return Ships[ shipKey ].slots[ typeToType[type] ].filter(element => (typeof element === 'number' ? element : element.class) === 0);
      }

      return Ships[ shipKey ].slots[ typeToType[type] ];
    }
  }

  throw new Error('Could not find ship "' + ship + '"');
}

/**
 * Get the fdName key for a blueprint
 * @param {string} moduleGroup The module group
 * @param {string} blueprintName The (lowercase) blueprint name
 * @returns {string|null}
 */
function lookupBlueprintFdIdAndFdName(moduleGroup, blueprintName) {
  if (!Modifications.modules[ moduleGroup ]?.blueprints) {
    console.warn('Could not find module blueprints for moduleGroup "' + moduleGroup + '"');
    return null;
  }

  for (const blueprint of Object.keys(Modifications.modules[ moduleGroup ].blueprints)) {
    if (!Modifications.blueprints?.[ blueprint ]?.name) {
      console.warn('Could not find name for blueprint "' + blueprint + '"');
      continue;
    }
    if (Modifications.blueprints[ blueprint ].name.toLowerCase() === blueprintName) {
      if (!Modifications.blueprints[ blueprint ].fdName) {
        console.warn('Could not find fdName for blueprint "' + blueprint + '"');
        return null;
      }

      return [
        Modifications.blueprints[ blueprint ].fdId,
        Modifications.blueprints[ blueprint ].fdName,
      ];
    }
  }
  return null;
}

/**
 * Get the Label for a blueprint feature
 * @param {string} moduleGroup The module group
 * @param {string} blueprintFeatureName The (lowercase) blueprint feature name
 * @returns {string|null}
 */
function lookupBlueprintFeatureLabel(moduleGroup, blueprintFeatureName) {
  if (!Modifications.modules[ moduleGroup ]?.modifications) {
    console.warn('Could not find module modifications for moduleGroup "' + moduleGroup + '"');
    return null;
  }

  for (const moduleModification of Modifications.modules[ moduleGroup ].modifications) {
    if (!moduleModification.feature) {
      console.warn('Could not find blueprint feature "' + blueprintFeatureName + '"');
      continue;
    }

    if (moduleModification.feature.toLowerCase() === blueprintFeatureName) {
      if (!moduleModification.fdName) {
        console.warn('Could not find fdName for blueprint feature "' + blueprintFeatureName + '"');
        return null;
      }

      return moduleModification.fdName;
    }
  }

  console.warn('Could not find label for blueprint feature "' + blueprintFeatureName + '"');
  return null;
}

/**
 * Get the fdev key for an experimental effect
 * @param {string} moduleGroup The module group
 * @param {string} experimentalEffectName The (lowercase) experimental effect
 * @returns {string|null}
 */
function lookupExperimentalEffectKey(moduleGroup, experimentalEffectName) {
  if (experimentalEffectName === undefined || experimentalEffectName === null) return null;
  if (!Modifications.modules?.[ moduleGroup ]?.specials) return null;

  for (const special of Modifications.modules[ moduleGroup ].specials) {
    if (!Modifications.specials?.[special]?.name) {
      console.warn('Could not find name for experimental effect feature "' + experimentalEffectName + '"');
      continue;
    }

    if (Modifications.specials[ special ].name.toLowerCase() === experimentalEffectName) {
      if (!Modifications.specials[ special ].edname) {
        console.warn('Could not find edname for experimental effect feature "' + experimentalEffectName + '"');
        return null;
      }

      return Modifications.specials[ special ].edname;
    }
  }
  return null;
}

// ---[ SLTF line functions ]-------------------------

/**
 * Checks whether the first line begins with an SLTF version signature
 * @param {string[]} lines The (case-insensitive) lines to inspect
 * @returns {boolean} True if the first line matches the signature pattern, false otherwise
 */
function checkSltfSignature(lines) {
  return (lines.length > 0 && lines[0].match(/^SLTF\/\d{1,2}\.\d{1,3}$/i) !== null);
}

/**
 * Converts raw text into normalized, non-empty lines. Removes a BOM at the beginning of the string, converts CRLF and
 * CR line endings to LF, collapses consecutive whitespace, trims, and drops lines that become empty
 * @param {string} importString Text to split and normalize
 * @returns {string[]} Normalized, non-empty lines
 */
function getPlainTextLines(importString) {
  return importString.replace(/^\uFEFF/, '') // drop BOM from the start of the string
    .replace(/\r\n?/g, '\n')// normalize line endings
    .split('\n')
    .map(line => line.replace(/\s+/g, ' ').trim())
    .filter(line => line !== ''); // drop whitespace only or empty lines
}

/**
 * Strip any line comment from lines in the given array of lines
 * @param {string[]} lines The (case-insensitive) array of lines
 * @returns {string[]} The array of lines with comments removed
 */
function stripLineComments(lines) {
  return lines.map((line) => {
    for (let i = 0; i < line.length; i++) {
      if (line[i] !== '#') continue;

      let backslashes = 0;
      for (let j = i - 1; j >= 0 && line[j] === '\\'; j--) { // look behind for backslashes
        backslashes++;
      }

      if (backslashes % 2 === 0) {
        return line.slice(0, i); // slice if this # was not escaped
      }
    }

    return line;
  });
}

/**
 * Normalizes an imported SLTF string and checks its size, line count, signature, line lengths, and remaining
 * disallowed control characters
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

  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(importString)) { // Reject any control characters other than tab; tabs are treated as ordinary whitespace
    throw new Error('SLTF line ' + (i + 1) + ' contains disallowed control character(s)');
  }

  let lines = getPlainTextLines(importString);
  if (lines.length > SLTF_MAX_LINES) {
    throw new Error('SLTF input exceeds the ' + SLTF_MAX_LINES + '-line limit');
  }

  if (!checkSltfSignature(lines)) {
    throw new Error('SLTF signature not found');
  }

  lines = stripLineComments(lines).map(line => line.trim()).filter(line => line !== ''); // remove comments, and drop any whitespace only and/or empty lines that may exist due to removing comments

  for (let i = 0; i < lines.length; i++) {
    if (lines[i].length > SLTF_MAX_LINE_LENGTH) {
      throw new Error('SLTF line ' + (i + 1) + ' exceeds the ' + SLTF_MAX_LINE_LENGTH + '-character limit');
    }
  }

  return lines;
}

/**
 * Get a module of a certain type
 * @param {string[]} lines The (lowercase) lines
 * @param {string} type The module type (i.e. 'core', etc.)
 * @returns {string[]}
 */
function getModuleLinesByType(lines, type) {
  const blockStartRegEx = new RegExp('^\\s*\\[\\s*' + RegExp.escape(type) + '\\s*\\]\\s*$');
  const blockEndRegEx = new RegExp('^\\s*\\[\\s*[a-z]+\\s*\\]\\s*$');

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

  return lines.slice(modulesBlockStart, modulesBlockEnd);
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
 * @param {string} line The (lowercase) line
 * @returns {string|null} The (lowercase) type of ship if found, null otherwise
 */
function getShipType(line) {
  const matches = line.match(/^ship \| ([^<]+)/i); // we don't take escaped < into account, but that is fine for ship types
  if (!matches) {
    throw new Error('Could not find ship type in line "' + line + '"');
  }
  return matches[1].trim().toLowerCase();
}

/**
 * Get the name given to this ship build by the user
 * @param {string} line The (lowercase) line
 * @returns {string} The name of the ship, or an empty string otherwise
 */
function getShipName(line) {
  if (line.substring(0, 6).toLowerCase() !== 'ship |') return '';

  return unescape(getAngleBracketEnclosedString(line), '<>');
}

/**
 * Get the ship type, and ship object
 * @param {string[]} lines The (lowercase) lines
 * @returns {[string, string, Object]}
 */
function getShip(lines) {
  if (lines.length < 2) {
    throw new Error('Could not find ship type');
  }

  const shipType = getShipType(lines[1]);
  const shipName = getShipName(lines[1]);
  for (const ship of Object.keys(Ships)) {
    const name = Ships[ ship ]?.properties?.name || null;
    if (name && name.toLowerCase() === shipType) {
      return [
        ship.toLowerCase(), // The Elite: Dangerous name for this ship model, in lower case
        shipName,
        Ships[ ship ],
      ];
    }
  }

  throw new Error('Found unknown ship type "' + shipType + '"');
}

/**
 * Get the slot type
 * @param {string} line The (lowercase) line
 * @returns {string|null}
 */
function getSlot(line) {
  const match = line.match(/^([a-z0-9]+)\s*\|/);
  if (match !== null) {
    return match[1];
  }
  return null;
}

/**
 * Get the ukName for a module
 * @param {string} line The (lowercase) line
 * @returns {string|null}
 */
function getModuleName(line) {
  const match = line.match(/^[a-z0-9]+\s*\|([^<]+)/);
  if (match !== null) {
    return match[1].trim();
  }
  return null;
}

/**
 * Get the size of a module from the (full, lowercase) module name
 * @param {string} line The (lowercase) line
 * @return {number|null}
 */
function getModuleSize(line) {
  const match = line.match(/^[a-z0-9]+\s*\|\s*(\d+)[a-z]\s*/);
  if (match !== null) {
    return Number(match[1]);
  }
  return null;
}

/**
 * Get the type (i.e. Standard, Military, Limpet, etc.) for a ship slot
 * @param {number|Object} shipSlot The ship slot from coriolis-data
 * @returns {string} The ship slot type (i.e. standard vs restricted slots such Military or Limpet)
 */
function getShipSlotType(shipSlot){
  if (shipSlot === undefined || shipSlot === null) {
    throw new Error('Found unexpected ship slot data type');
  }

  if (typeof shipSlot === 'number') { // the 'standard' ship slots
    return 'Slot';
  }

  if (!shipSlot.name || !shipSlot.class) {
    console.warn('Found unexpected optional internal ship slot definition');
    return '';
  }

  return shipSlot.name;
}

/**
 * Get the size for a ship slot
 * @param {number|Object} shipSlot The ship slot from coriolis-data
 * @returns {number} The ship slot size
 */
function getShipSlotSize(shipSlot){
  if (shipSlot === undefined || shipSlot === null) {
    throw new Error('Found unexpected ship slot data type');
  }

  if (typeof shipSlot === 'number') { // the 'standard' ship slots
    return shipSlot;
  }

  if (!shipSlot.name || !shipSlot.class) {
    console.warn('Found unexpected optional internal ship slot definition');
    return Infinity;
  }

  return shipSlot.class;
}

// ---[ Engineering functions ]-------------------------

/**
 * Get the blueprint string(s), and the experimental effect string from a line
 * @param {string} line The (lowercase) line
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
 * @param {string} blueprintString The (lowercase) blueprint string
 * @returns {[string|null, number|null]} The (lowercase) name, and the grade
 */
function getBlueprintNameAndGrade(blueprintString) {
  const matches =  (blueprintString || '').match(/^\s*(.+?)\s+g([1-5])\s*$/);
  if (!matches) {
    return [null, null];
  }

  return [
    matches[1].toLowerCase(),
    Number(matches[2]),
  ];
}

/**
 * Get the features for the given blueprint, at the given grade
 * @param {string} moduleGroup The module group
 * @param {string} blueprintName The (lowercase) blueprint name
 * @param {number} blueprintGrade The blueprint grade
 * @returns {{[featureName: string]: [number, number]}|{}} The two values for each feature for this blueprint, for the given grade
 */
function getBlueprintFeaturesForGrade(moduleGroup, blueprintName, blueprintGrade) {
  if (!Modifications.modules?.[ moduleGroup ]?.blueprints) return {};

  for (const blueprintForModule of Object.keys(Modifications.modules[ moduleGroup ].blueprints)) {
    if (!Modifications.blueprints?.[ blueprintForModule ]?.name) {
      console.warn('Could not find name for blueprint "' + blueprintForModule + '"');
      continue;
    }

    if (Modifications.blueprints[ blueprintForModule ].name.toLowerCase() === blueprintName) {
      return Modifications.blueprints[ blueprintForModule ]?.grades?.[blueprintGrade]?.features || {};
    }
  }

  return {};
}

/**
 * Get the best value for a feature
 * @param {[number, number]} blueprintFeatureValues
 * @param {boolean} higherIsBetter
 * @returns {number|null}
 */
function getBestBlueprintFeatureValue(blueprintFeatureValues, higherIsBetter) {
  if (!Array.isArray(blueprintFeatureValues) || blueprintFeatureValues.length === 0) return null;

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
  if (!Modifications.modifications[featureName]) {
    console.warn('Could not find modifications for feature "' + featureName + '"');
    return null;
  }
  if (!Modifications.modifications[featureName].method) {
    console.warn('Could not find method for modifications for feature "' + featureName + '"');
    return null;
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

  throw new Error('Found unknown modification method "' + modification.method + '"');
}

/**
 * Applies the blueprints to the module, in order, and works out the modified feature values. The first blueprint sets the main blueprint
 * @param {Object} module The module data from coriolis-data
 * @param {string[]} blueprints The array of (lowercase) blueprint strings
 * @returns {[{fdName?: string, grade?: number}, {[featureName: string]: number}, {[featureName: string]: number}]} the first blueprint name and grade, original value for each affected feature, and the modified value for each affected feature
 */
function applyBlueprints(module, blueprints) {
  const moduleMainBlueprint = {fdId: null, fdName: null, grade: null};
  const moduleOriginalFeatureValues = {};
  const modifiedFeatureValues = {};

  for (const blueprintString of blueprints) {
    const [blueprintName, blueprintGrade] = getBlueprintNameAndGrade(blueprintString);
    if (blueprintName === null || blueprintGrade === null) {
      continue;
    }

    if (!moduleMainBlueprint.fdName) { // The 'main' blueprint is simply the first blueprint we can find a name for
      const [fdId, fdName] = lookupBlueprintFdIdAndFdName(module.grp, blueprintName);
      if (fdName !== null) {
        moduleMainBlueprint.fdId = fdId;
        moduleMainBlueprint.fdName = fdName;
        moduleMainBlueprint.grade = blueprintGrade;
      }
    }

    const blueprintFeaturesForGrade = getBlueprintFeaturesForGrade(module.grp, blueprintName, blueprintGrade);
    for (const blueprintFeatureName of Object.keys(blueprintFeaturesForGrade)) {
      if (!hasNonNullProperty(module, blueprintFeatureName)) continue; // This particular feature, while part of the blueprint, is not applicable to this module

      if (!hasNonNullProperty(moduleOriginalFeatureValues, blueprintFeatureName)) {
        moduleOriginalFeatureValues[ blueprintFeatureName ] = module[ blueprintFeatureName ];
      }

      const moduleOriginalFeatureValue = modifiedFeatureValues[ blueprintFeatureName ] ?? moduleOriginalFeatureValues[ blueprintFeatureName ];
      const higherIsBetter = Modifications.modifications[ blueprintFeatureName ]?.higherbetter;
      if (higherIsBetter === undefined || higherIsBetter === null) {
        console.warn('Could not find higherbetter for modifications for blueprint "' + blueprintFeatureName + '"');
        continue;
      }
      const blueprintFeatureBestValue = getBestBlueprintFeatureValue(blueprintFeaturesForGrade[ blueprintFeatureName ], higherIsBetter);
      if (blueprintFeatureBestValue === null) {
        console.warn('Could not find best value for modifications for blueprint "' + blueprintFeatureName + '"');
        continue;
      }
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
 * @param {string} experimentalEffect The (lowercase) experimental effect
 * @param {Object} originalFeatureValues Original feature values from applyBlueprints
 * @param {Object} modifiedValues Modified feature values from applyBlueprints
 * @returns {[string|null, {[key: string]: number}, {[key: string]: number}]} the experimental effect key, or null if none applies, the updated copy of the original values, and the updated copy of the modified values
 */
function applyExperimentalEffect(module, experimentalEffect, originalFeatureValues, modifiedValues) {
  // Work on copies so we don't change the caller's objects
  const moduleOriginalFeatureValues = { ...originalFeatureValues };
  const modifiedFeatureValues = { ...modifiedValues };

  const experimentalEffectKey = lookupExperimentalEffectKey(module.grp, experimentalEffect);
  if (experimentalEffectKey !== null) {
    const experimentalEffectFeatures = Modifications.modifierActions[ experimentalEffectKey ] || {};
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
 * Get the engineering information object for a given module, if any
 * @param {Object} module
 * @param {string[]} blueprints The array of (lowercase) blueprint strings
 * @param {string} experimentalEffect The (lowercase) experimental effect
 * @returns {Object|null}
 */
function getEngineeringObject(module, blueprints, experimentalEffect) {
  if (!Array.isArray(blueprints) || blueprints.length === 0) return null; // and experimental effects can only be applied to modules previously modified by a blueprint

  const [moduleMainBlueprint, blueprintOriginalValues, blueprintModifiedValues] = applyBlueprints(module, blueprints);
  if (moduleMainBlueprint.fdName === null) {
    return null; // we could not resolve any blueprint
  }
  const [experimentalEffectKey, moduleOriginalFeatureValues, modifiedFeatureValues] = applyExperimentalEffect(module, experimentalEffect, blueprintOriginalValues, blueprintModifiedValues);

  const engineeringObject = {
    BlueprintID: moduleMainBlueprint.fdId,
    BlueprintName: moduleMainBlueprint.fdName,
    Level: moduleMainBlueprint.grade,
    Quality: 1,
  };

  if (experimentalEffectKey) {
    engineeringObject.ExperimentalEffect = experimentalEffectKey;
  }

  engineeringObject.Modifiers = []; // Add modifiers last, so we get the same element order as in the Journal's loadout event

  // Pack modifiers into array of objects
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

/**
 * Get the module object
 * @param {string} slotName The name for this slot
 * @param {Object} module The module object from coriolis-data
 * @param {string[]} blueprints The array of (lowercase) blueprint strings
 * @param {string} experimentalEffect The (lowercase) experimental effect
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number}}
 */
function getModuleObject(slotName, module, blueprints= [], experimentalEffect= '') {
  const moduleObject = {
    Slot: slotName,
    Item: module.symbol.toLowerCase(), // Journal Loadout event JSON has this in lower case for some reason
    On: true,
    Priority: 0,
  };

  const engineering = getEngineeringObject(module, blueprints, experimentalEffect);
  if (engineering) {
    moduleObject.Engineering = engineering;
  }

  return moduleObject;
}

/**
 * Get the default armour module for a ship
 * @param {string} ship The (lowercase) ship
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number}}
 */
function getDefaultArmourModuleObject(ship) {
  const fdShipKey = lookupFdShipKey(ship);

  for (const module of Modules.standard.bh) {
    if (module.ship.toLowerCase() === fdShipKey && module.cost === 0) {
      return getModuleObject('Armour', module);
    }
  }
  throw new Error('Could not find default armour module for ship "' + fdShipKey + '"');
}

/**
 * Get the default core module symbol for a ship
 * @param {string} ship The (lowercase) ship
 * @param {string} slot
 * @param {string} defaultClassRating
 * @param {string} moduleGroup
 * @returns {Object}
 */
function getDefaultCoreModuleObject(ship, slot, defaultClassRating, moduleGroup) {
  const slotToSlotName = {pp: 'PowerPlant', thr: 'MainEngines', fsd: 'FrameShiftDrive', ls: 'LifeSupport', pd: 'PowerDistributor', sen: 'Radar', ft: 'FuelTank'};

  for (const module of Modules.standard[ moduleGroup ]) { // Some default modules are identified by their id, rather than their class & rating
    if (module.id === defaultClassRating) {
      return getModuleObject(slotToSlotName[ slot ], module);
    }
  }

  for (const module of Modules.standard[ moduleGroup ]) {
    if (module.class + module.rating === defaultClassRating) {
      return getModuleObject(slotToSlotName[ slot ], module);
    }
  }

  throw new Error('Could not find default "' + slotToSlotName[ slot ] + '" module for ship "' + ship + '"');
}

/**
 * Get the armour module object
 * @param {string} ship The (lowercase) ship
 * @param {string} armourName The (lowercase) armour name
 * @param {string[]} blueprints The array of (lowercase) blueprint strings
 * @param {string} experimentalEffect The (lowercase) experimental effect
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number, Engineering?: Object}|null}
 */
function getArmourModuleObject(ship, armourName, blueprints, experimentalEffect) {
  const fdShipKey = lookupFdShipKey(ship);

  for (const module of Modules.standard.bh) {
    const modulePreEngineered = module.preEngineered ? ' (Pre-Engineered)' : '';
    const moduleArmour = module.name + modulePreEngineered;

    if (module.ship.toLowerCase() === fdShipKey && moduleArmour.toLowerCase() === armourName) {
      return getModuleObject('Armour', module, blueprints, experimentalEffect);
    }
  }

  console.warn('Could not find Armour module "' + armourName + '" for the given ship');
  return null;
}

/**
 * Get a core module object
 * @param {string} slot The core slot name
 * @param {string} moduleName The (lowercase) module name
 * @param {string[]} blueprints The array of (lowercase) blueprint strings
 * @param {string} experimentalEffect The (lowercase) experimental effect
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number, Engineering?: Object}|null}
 */
function getCoreModuleObject(slot, moduleName, blueprints, experimentalEffect) {
  const slotToGroup = {pp: 'pp', thr: 't', fsd: 'fsd', ls: 'ls', pd: 'pd', sen: 's', ft: 'ft'};
  const slotToSlotName = {pp: 'PowerPlant', thr: 'MainEngines', fsd: 'FrameShiftDrive', ls: 'LifeSupport', pd: 'PowerDistributor', sen: 'Radar', ft: 'FuelTank'};

  if (!Object.keys(slotToGroup).includes(slot)) {
    console.warn('Found unknown core module slot "' + slot + '"');
    return null;
  }

  for (const module of Modules.standard[ slotToGroup[slot] ]) {
    const preEngineered = module.preEngineered ? ' (Pre-Engineered)' : '';
    const classRatingName = (module.class + module.rating + ' ' + module.ukName + preEngineered).toLowerCase();
    if (classRatingName === moduleName) {
      return getModuleObject(slotToSlotName[slot], module, blueprints, experimentalEffect);
    }
  }

  console.warn('Could not find ' + slotToSlotName[slot] + ' module "' + moduleName + '"');
  return null;
}

/**
 * Get a weapon module object for a certain slot
 * @param {string} slotSize
 * @param {number} slotSizeCount
 * @param {string} moduleName
 * @param {string[]} blueprints The array of (lowercase) blueprint strings
 * @param {string} experimentalEffect The (lowercase) experimental effect
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number, Engineering?: Object}|null}
 */
function getWeaponModuleObject(slotSize, slotSizeCount, moduleName, blueprints, experimentalEffect) {
  const mountToMount = {F: 'Fixed', G: 'Gimballed', T: 'Turreted'};
  const slotToSlot = {h: 'Huge', l: 'Large', m: 'Medium', s: 'Small'};

  if (!hasNonNullProperty(slotToSlot, slotSize)) {
    console.warn('Found an unexpected slot size "' + slotSize + '"');
    return null;
  }

  const moduleGroups = Modules.hardpoints;
  for (const grp of Object.keys(moduleGroups)) {
    for (const module of moduleGroups[grp]) {
      if (module.class === 0) continue; // Skip utility modules

      if (module.mount && !hasNonNullProperty(mountToMount, module.mount)) {
        console.warn('Found a module with an unknown mount type "' + module.mount + '"');
        continue;
      }

      const moduleMount = module.mount ? ' [' + mountToMount[ module.mount ] + ']' : '';
      const preEngineered = module.preEngineered ? ' (Pre-Engineered)' : '';
      const classRatingNameMount = (module.class + module.rating + ' ' + module.ukName + moduleMount + preEngineered).toLowerCase();
      if (classRatingNameMount === moduleName) {
        const slotName = slotToSlot[slotSize] + 'Hardpoint' + slotSizeCount;
        return getModuleObject(slotName, module, blueprints, experimentalEffect);
      }
    }
  }

  return null;
}

/**
 * Get a utility module object for a certain slot
 * @param {number} slotCount
 * @param {string} moduleName
 * @param {string[]} blueprints The array of (lowercase) blueprint strings
 * @param {string} experimentalEffect The (lowercase) experimental effect
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number, Engineering?: Object}|null}
 */
function getUtilityModuleObject(slotCount, moduleName, blueprints, experimentalEffect) {
  const moduleGroups = Modules.hardpoints;
  for (const grp of Object.keys(moduleGroups)) {
    const modules = moduleGroups[grp];
    for (const module of modules) {
      if (module.class > 0) continue; // Skip weapon modules

      const preEngineered = module.preEngineered ? ' (Pre-Engineered)' : '';
      const classRatingName = (module.class + module.rating + ' ' + module.ukName + preEngineered).toLowerCase();
      if (classRatingName === moduleName) {
        const slotName = 'TinyHardpoint' + slotCount;
        return getModuleObject(slotName, module, blueprints, experimentalEffect);
      }
    }
  }

  return null;
}

/**
 * Get an optional internal module object for a certain slot
 * @param {string} slotType
 * @param {number} slotSize
 * @param {number} slotCount
 * @param {string} moduleName
 * @param {string[]} blueprints The array of (lowercase) blueprint strings
 * @param {string} experimentalEffect The (lowercase) experimental effect
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number, Engineering?: Object}|null}
 */
function getOptionalModuleObject(slotType, slotSize, slotCount, moduleName, blueprints, experimentalEffect) {
  const moduleGroups = Modules.internal;

  for (const grp of Object.keys(moduleGroups)) {
    const modules = moduleGroups[grp];
    for (const module of modules) {
      const preEngineered = module.preEngineered ? ' (Pre-Engineered)' : '';
      const classRatingName = (module.class + module.rating + ' ' + module.ukName + preEngineered).toLowerCase();
      if (classRatingName === moduleName) {




        const slotName = slotType + String(slotCount).padStart(2, '0') + (slotType === 'Slot' ? '_Size' + slotSize : '');




        return getModuleObject(slotName, module, blueprints, experimentalEffect);
      }
    }
  }

  return null;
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

// ---[ get SLEF module arrays ]-------------------------

/**
 * Get the default core module objects for a given ship
 * @param {string} ship The (lowercase) ship
 * @param {Object} shipData The ship data object from coriolis-data
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number, Engineering?: Object}[]}
 */
function getDefaultCoreModules(ship, shipData) {
  const slotToGroup = {arm: 'bh', pp: 'pp', thr: 't', fsd: 'fsd', ls: 'ls', pd: 'pd', sen: 's', ft: 'ft'};
  const slotToIndex = {pp: 0, thr: 1, fsd: 2, ls: 3, pd: 4, sen: 5, ft: 6}; // bulkheads are not listed in the shipData.defaults.standard array

  const defaultCoreModules = [];
  for (const slot of Object.keys(slotToGroup)) {
    if (slot === 'arm') {
      defaultCoreModules.push( getDefaultArmourModuleObject(ship) );
    } else {
      const defaultClassRating = shipData.defaults?.standard?.[ slotToIndex[slot] ] ?? null;
      if (defaultClassRating !== null) {
        defaultCoreModules.push( getDefaultCoreModuleObject(ship, slot, defaultClassRating, slotToGroup[slot]) );
      }
    }
  }

  return defaultCoreModules;
}

/**
 * Get all core modules as an array
 * @param {string} ship The (lowercase) ship
 * @param {string[]} lines The (lowercase) lines
 * @param {Object} shipData The ship data object from coriolis-data
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number, Engineering?: Object}[]}
 */
function getCoreModules(ship, lines, shipData) {
  const slotToIndex = {arm: 0, pp: 1, thr: 2, fsd: 3, ls: 4, pd: 5, sen: 6, ft: 7};
  const shipCoreSlots = structuredClone(lookupSlotsForShip(ship, 'core'));
  const coreModules = getDefaultCoreModules(ship, shipData);

  const coreModuleLines = getModuleLinesByType(lines, 'core');
  for (let i = 1; i < coreModuleLines.length; i++) { // skip section header
    const slot = getSlot(coreModuleLines[i]);

    if (!Object.hasOwn(slotToIndex, slot)) {
      throw new Error('Found unknown core slot "' + slot + '"');
    }

    const moduleName = getModuleName(coreModuleLines[i]);
    const [blueprints, experimentalEffect] = getEngineeringStrings(coreModuleLines[i]);
    if (slot === 'arm') {
      const armourModuleObject = getArmourModuleObject(ship, moduleName, blueprints, experimentalEffect);
      if (armourModuleObject !== null) {
        coreModules[ slotToIndex[slot] ] = armourModuleObject;
      }
      continue;
    }

    const shipSlotSize = shipCoreSlots[ slotToIndex[slot] - 1]; // The armour slot is not present in coriolis-data, hence the -1
    const moduleSize = getModuleSize(coreModuleLines[i]);

    if (moduleSize > shipSlotSize) {
      console.warn('Core module "' + moduleName + '" too large for the available slot');
      continue;
    }

    const coreModuleObject = getCoreModuleObject(slot, moduleName, blueprints, experimentalEffect);
    if (coreModuleObject !== null) {
      coreModules[ slotToIndex[slot] ] = coreModuleObject;
    }
  }

  return coreModules;
}

/**
 * Get all the optional internal module objects
 * @param {string} ship The (lowercase) ship
 * @param {string[]} lines The (lowercase) lines
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number, Engineering?: Object}[]}
 */
function getOptionalModules(ship, lines) {
  const optionalModuleLines = getModuleLinesByType(lines, 'optional');
  const shipOptionalInternalSlots = structuredClone(lookupSlotsForShip(ship, 'optional'));

  const slotsCount = {};
  const optionalModules = [];

  for (let i = 1; i < optionalModuleLines.length; i++) { // skip section header
    const slot = getSlot(optionalModuleLines[i]);

    if (typeof slot !== 'string' || slot.length < 2) {
      console.warn('Could not find a valid slot for optional module');
      continue;
    }

    const slotSize = Number(slot.slice(1));
    if (!Number.isFinite(slotSize)) {
      console.warn('Could not find a valid slot size for optional module');
      continue;
    }

    let shipSlot, shipSlotType, shipSlotSize;
    do {
      shipSlot = shipOptionalInternalSlots.shift();
      if (shipSlot === undefined) {
        console.warn('No suitable internal slot remains for size "' + slotSize + '"');
        return optionalModules; // return whatever we build up to this point
      }

      shipSlotType = getShipSlotType(shipSlot);
      shipSlotSize = getShipSlotSize(shipSlot);
    } while (shipSlotSize > slotSize); // skip larger ship slots that have been skipped over in the SLTF data

    if (shipSlotSize < slotSize) {
      shipOptionalInternalSlots.unshift(shipSlot); // keep this smaller ship slot available for the next iteration of this loop
      console.warn('No internal slot matches imported slot size "' + slotSize + '"');
      continue;
    }

    const moduleName = getModuleName(optionalModuleLines[i]);
    const moduleSize = getModuleSize(optionalModuleLines[i]);
    if (moduleSize > slotSize) { // Note: at this point, shipSlotSize === slotSize
      console.warn('Optional Internal module "' + moduleName + '" too large for the available slot');
      continue;
    }

    const [blueprints, experimentalEffect] = getEngineeringStrings(optionalModuleLines[i]);
    const optionalModule = getOptionalModuleObject(shipSlotType, slotSize, (slotsCount[shipSlotType] || 0) + 1, moduleName, blueprints, experimentalEffect);
    if (optionalModule !== null) {
      optionalModules.push(optionalModule);
      slotsCount[shipSlotType] = (slotsCount[shipSlotType] || 0) + 1;
    }
  }

  return optionalModules;
}

/**
 * Get all the defined weapon module objects
 * @param {string} ship The (lowercase) ship
 * @param {Array} lines The (lowercase) lines
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number, Engineering?: Object}[]}
 */
function getWeaponModules(ship, lines) {
  const slotsCount = {h: 0, l: 0, m: 0, s: 0};
  const slotToSlotSize = {h: 4, l: 3, m: 2, s: 1};
  const weaponModuleLines = getModuleLinesByType(lines, 'hardpoints');
  const shipWeaponSlots = structuredClone(lookupSlotsForShip(ship, 'hardpoints'));

  const weaponModules = [];
  for (let i = 1; i < weaponModuleLines.length; i++) { // skip section header
    const slot = getSlot(weaponModuleLines[i]);
    const slotSize = slotToSlotSize[slot];

    if (slotSize === undefined) {
      console.warn('Unknown hardpoint slot size "' + slot + '"');
      continue;
    }

    const moduleName = getModuleName(weaponModuleLines[i]);
    const moduleSize = getModuleSize(weaponModuleLines[i]);

    let shipSlot, shipSlotSize;
    do {
      shipSlot = shipWeaponSlots.shift();
      if (shipSlot === undefined) {
        console.warn('No suitable hardpoint slot remains for size "' + slotSize + '"');
        return weaponModules; // return whatever we build up to this point
      }

      shipSlotSize = getShipSlotSize(shipSlot);
    } while (shipSlotSize > slotSize); // skip larger ship slots that have been skipped over in the SLTF data

    if (shipSlotSize < slotSize) {
      shipWeaponSlots.unshift(shipSlot); // keep this smaller ship slot available for the next iteration of this loop
      console.warn('No hardpoint slot matches imported slot size "' + slotSize + '"');
      continue;
    }

    if (moduleSize > slotSize) { // Note: at this point, shipSlotSize === slotSize
      console.warn('Hardpoint module "' + moduleName + '" too large for the available slot');
      continue;
    }

    const [blueprints, experimentalEffect] = getEngineeringStrings(weaponModuleLines[i]);
    const weaponModule = getWeaponModuleObject(slot, slotsCount[slot] + 1, moduleName, blueprints, experimentalEffect);
    if (weaponModule !== null) {
      weaponModules.push(weaponModule);
      slotsCount[slot]++;
    }
  }

  return weaponModules;
}

/**
 * Get all the defined utility module objects
 * @param {string} ship The (lowercase) ship
 * @param {Array} lines The (lowercase) lines
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number, Engineering?: Object}[]}
 */
function getUtilityModules(ship, lines) {
  const utilityModuleLines = getModuleLinesByType(lines, 'utility');
  const shipUtilitySlots = structuredClone(lookupSlotsForShip(ship, 'utility'));

  let slotCount = 0;
  const utilityModules = [];
  for (let i = 1; i < utilityModuleLines.length; i++) { // skip section header
    const moduleName = getModuleName(utilityModuleLines[i]);

    const shipSlot = shipUtilitySlots.shift();
    if (shipSlot === undefined) {
      console.warn('There are not enough utility slots to accommodate module "' + moduleName + '"');
      return utilityModules; // return whatever we build up to this point
    }

    const shipSlotSize = getShipSlotSize(shipSlot);
    const moduleSize = getModuleSize(utilityModuleLines[i]);
    if (moduleSize > shipSlotSize) {
      console.warn('Utility module "' + moduleName + '" too large for the available slot');
      continue;
    }

    const [blueprints, experimentalEffect] = getEngineeringStrings(utilityModuleLines[i]);
    const utilityModule = getUtilityModuleObject(slotCount + 1, moduleName, blueprints, experimentalEffect);
    if (utilityModule !== null) {
      utilityModules.push(utilityModule);
      slotCount++;
    }
  }

  return utilityModules;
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
 * @param {string} ship The (lowercase) ship
 * @param {string[]} lines The lines
 * @param {Object} shipData The ship data object from coriolis-data
 * @returns {{Slot: string, Item: string, On: boolean, Priority: number, Engineering?: Object}[]}
 */
function getAllModules(ship, lines, shipData) {
  const modules = [];

  lines = lines.map(line => line.toLowerCase()); // Make sure all lines are in lowercase

  modules.push(... getCoreModules(ship, lines, shipData));
  modules.push(... getOptionalModules(ship, lines));
  modules.push(... getWeaponModules(ship, lines));
  modules.push(... getUtilityModules(ship, lines));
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
  if (typeof importString !== 'string') return false;

  const lines = getPlainTextLines(importString.substring(0, 100)); // guard against call getPlainTextLines() with an arbitrary large payload

  return checkSltfSignature(lines);
}

/**
 * Transform a Coriolis SLTF plain-text format ship layout into an SLEF JSON object
 * @param  {string} importString The plain-text string in SLTF format
 * @return {[Object]} the SLEF object wrapped in an array
 */
export function getSlefFromSltfFormat(importString) {
  const lines = normalizeAndValidateLines(importString);
  const [ship, shipName, shipData] = getShip(lines);
  const modules = getAllModules(ship, lines, shipData); // pass lowercased lines

  const shipObject = {
    header: {appName: 'Coriolis', appVersion: '1.0', appURL: 'https://coriolis.io/', appCustomProperties: {importMethod: 'Auto generated from SLTF'}},
    data: {
      Ship: ship,
      ShipName: shipName,
      Modules: modules,
    },
  };

  // console.log('SUCCESS!');
  // console.log(shipObject);

  return [shipObject];
}
