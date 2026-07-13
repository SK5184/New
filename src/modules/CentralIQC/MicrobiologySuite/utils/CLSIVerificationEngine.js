/**
 * Mock CLSI Verification Engine & Antibiotic Master Backend
 * In a real application, this would fetch from the ERP Admin CLSI database.
 */

// Global Mock DB representing the "Antibiotic QC Master" from ERP Admin
export let CLSI_MASTER_DB = [
  {
    id: 1,
    platform: "Adagio",
    strain: "Escherichia coli ATCC 25922",
    antibiotic: "Ampicillin",
    diskContent: "10 µg",
    testType: "Zone",
    minRange: 15,
    maxRange: 21,
    clsiYear: "2026",
    active: true
  },
  {
    id: 2,
    platform: "Adagio",
    strain: "Escherichia coli ATCC 25922",
    antibiotic: "Ciprofloxacin",
    diskContent: "5 µg",
    testType: "Zone",
    minRange: 29,
    maxRange: 38,
    clsiYear: "2026",
    active: true
  },
  {
    id: 3,
    platform: "VITEK 2",
    strain: "Escherichia coli ATCC 25922",
    antibiotic: "Gentamicin",
    diskContent: "N/A",
    testType: "MIC",
    minRange: 0.25,
    maxRange: 1,
    clsiYear: "2026",
    active: true
  },
  {
    id: 4,
    platform: "VITEK 2",
    strain: "Escherichia coli ATCC 25922",
    antibiotic: "Imipenem",
    diskContent: "N/A",
    testType: "MIC",
    minRange: 0.06,
    maxRange: 0.25,
    clsiYear: "2026",
    active: true
  },
  {
    id: 5,
    platform: "Manual (Kirby-Bauer)",
    strain: "Pseudomonas aeruginosa ATCC 27853",
    antibiotic: "Meropenem",
    diskContent: "10 µg",
    testType: "Zone",
    minRange: 27,
    maxRange: 33,
    clsiYear: "2026",
    active: true
  }
];

/**
 * Returns available strains for a given platform based on configured panels.
 */
export const getStrainsForPlatform = (platform, year = "2026") => {
  const matching = CLSI_MASTER_DB.filter(p => p.platform === platform && p.clsiYear === year && p.active);
  const strains = [...new Set(matching.map(p => p.strain))];
  return strains;
};

/**
 * Returns the configured panel of antibiotics for a given platform and strain.
 */
export const getPanelForPlatformAndStrain = (platform, strain, year = "2026") => {
  return CLSI_MASTER_DB.filter(
    p => p.platform === platform && p.strain === strain && p.clsiYear === year && p.active
  );
};

/**
 * Verifies a single AST QC result against the master database limits.
 */
export const verifyQcResult = (panelItem, value) => {
  if (!panelItem || value === null || value === undefined || value === "") {
    return { status: "Unknown", reason: "Missing value or reference limit." };
  }

  const numVal = parseFloat(value);
  if (isNaN(numVal)) {
    return { status: "Fail", reason: "Invalid numeric input." };
  }

  const pass = numVal >= panelItem.minRange && numVal <= panelItem.maxRange;
  const unit = panelItem.testType === "Zone" ? "mm" : "µg/mL";

  return {
    status: pass ? "Pass" : "Fail",
    reason: `${panelItem.testType} ${numVal} ${unit} is ${pass ? 'within' : 'outside'} acceptable range [${panelItem.minRange} - ${panelItem.maxRange}]`
  };
};

/**
 * Mocks saving a new entry to the ERP Admin Master DB
 */
export const addPanelEntry = (entry) => {
  const newId = CLSI_MASTER_DB.length > 0 ? Math.max(...CLSI_MASTER_DB.map(r => r.id)) + 1 : 1;
  CLSI_MASTER_DB.push({ ...entry, id: newId, active: true });
};

/**
 * Mocks deleting an entry from the ERP Admin Master DB
 */
export const deletePanelEntry = (id) => {
  CLSI_MASTER_DB = CLSI_MASTER_DB.filter(e => e.id !== id);
};
