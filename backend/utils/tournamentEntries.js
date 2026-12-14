const getEntryDivision = entry => entry.partnerName && entry.partnerName.trim() ? "duo" : "solo";

const getEntryCategoryKey = entry => entry.categoryKey || `legacy-${getEntryDivision(entry)}`;

const groupEntriesByCategory = entries => entries.reduce((groups, entry) => {
  const categoryKey = getEntryCategoryKey(entry);
  if (!groups[categoryKey]) groups[categoryKey] = [];
  groups[categoryKey].push(entry);
  return groups;
}, {});

const groupEntriesByDivision = entries => entries.reduce((groups, entry) => {
  groups[getEntryDivision(entry)].push(entry);
  return groups;
}, { solo: [], duo: [] });

const canGenerateBrackets = entries => {
  const activeCategories = Object.values(groupEntriesByCategory(entries)).filter(group => group.length > 0);
  return activeCategories.length > 0 && activeCategories.every(group => group.length >= 2);
};

const entryMatchesCategoryFormat = (entry, category) => {
  if (!category) return false;
  const format = category.genderDivision === "mixed" ? "duo" : category.format;
  return (format === "duo") === Boolean(entry.partnerName && entry.partnerName.trim());
};

module.exports = {
  getEntryDivision,
  getEntryCategoryKey,
  groupEntriesByCategory,
  groupEntriesByDivision,
  canGenerateBrackets,
  entryMatchesCategoryFormat
};
