/* =============================================
   CARDVALUE — RANKING ENGINE + UI
   ============================================= */

// ---- STATE ----
let allCards = [];
let pointsValuations = {};
let transferValuations = {};
let valuationMode = 'transfer'; // 'transfer' or 'cash'
let currentFilter = 'all';
let currentSort = 'net-value';
let currentSearch = '';
let compareList = []; // max 3 cards
let isPersonalized = false;

// Average American monthly card spending, split the way issuers actually
// define bonus categories. Totals $2,000/mo; the finer buckets are carved out
// of groceries, online and "everything else". Utilities and rent default to
// $0 because many people pay those by bank transfer or face a card fee.
const DEFAULT_SPENDING = {
  dining: 500, groceries: 350, travel: 200, gas: 150,
  streaming: 40, transit: 60, online: 200, drugstores: 40, entertainment: 60,
  wholesale: 100, phone: 100, utilities: 0, rent: 0, other: 200,
};
let currentSpending = { ...DEFAULT_SPENDING };

// ---- BANK TIER REWARDS STATE (Phase 3) ----
// Keyed by program name. tierIndex 0 = "None"/base. deposits = user-entered $ they hold at the bank.
let bankRelationships = {
  "BofA Preferred Rewards": { tierIndex: 0, deposits: 0 },
  "US Bank Smartly":         { tierIndex: 0, deposits: 0 }
};
// Comparison APY — what the user could earn elsewhere (e.g., HYSA). Used to compute opportunity cost.
let comparisonApy = 4.5;

// ---- ISSUER LOGOS ----
const ISSUER_LOGOS = {
  'Chase': 'https://www.google.com/s2/favicons?domain=chase.com&sz=128',
  'American Express': 'https://www.google.com/s2/favicons?domain=americanexpress.com&sz=128',
  'Citi': 'https://www.google.com/s2/favicons?domain=citi.com&sz=128',
  'Capital One': 'https://www.google.com/s2/favicons?domain=capitalone.com&sz=128',
  'Discover': 'https://www.google.com/s2/favicons?domain=discover.com&sz=128',
  'Bank of America': 'https://www.google.com/s2/favicons?domain=bankofamerica.com&sz=128',
  'Wells Fargo': 'https://www.google.com/s2/favicons?domain=wellsfargo.com&sz=128',
  'Wells Fargo (Bilt)': 'https://www.google.com/s2/favicons?domain=bfrb.io&sz=128',
  'US Bank': 'https://www.google.com/s2/favicons?domain=usbank.com&sz=128',
  'Goldman Sachs (Apple)': 'https://www.google.com/s2/favicons?domain=apple.com&sz=128',
  'Robinhood (Coastal Community Bank)': 'https://www.google.com/s2/favicons?domain=robinhood.com&sz=128',
  'Alliant Credit Union': 'https://www.google.com/s2/favicons?domain=alliantcreditunion.org&sz=128',
  'Citi (Costco)': 'https://www.google.com/s2/favicons?domain=costco.com&sz=128',
  'Elan Financial (Fidelity)': 'https://www.google.com/s2/favicons?domain=fidelity.com&sz=128',
  'SoFi (The Bank of Missouri)': 'https://www.google.com/s2/favicons?domain=sofi.com&sz=128',
  'Synchrony (Venmo)': 'https://www.google.com/s2/favicons?domain=venmo.com&sz=128',
  'PNC Bank': 'https://www.google.com/s2/favicons?domain=pnc.com&sz=128',
  'Chase (Amazon)': 'https://www.google.com/s2/favicons?domain=amazon.com&sz=128',
};

const ISSUER_EMOJI = {
  'Chase': '🔵',
  'American Express': '🟦',
  'Citi': '🔷',
  'Capital One': '♦️',
  'Discover': '🟠',
  'Bank of America': '🏦',
  'Wells Fargo': '🔴',
  'US Bank': '🏛️',
  'Wells Fargo (Bilt)': '🏠',
  'Goldman Sachs (Apple)': '⬛',
  'Robinhood (Coastal Community Bank)': '🟢',
  'Alliant Credit Union': '🔵',
  'Citi (Costco)': '🟥',
  'Elan Financial (Fidelity)': '🟩',
  'SoFi (The Bank of Missouri)': '🟣',
  'Synchrony (Venmo)': '💙',
  'PNC Bank': '🟡',
  'Chase (Amazon)': '🟧',
};

// ---- CURRENCY LABELS ----
const CURRENCY_NAMES = {
  'chase_ur': 'UR',
  'amex_mr': 'MR',
  'capital_one_miles': 'Miles',
  'citi_ty': 'TY',
  'cashback': 'Cash back',
  'bilt_points': 'Bilt',
  'wells_fargo_pts': 'WF',
  'usbank_pts': 'USB',
  'bofa_pts': 'BofA',
  'alliant_cashback': 'Cash back',
  'robinhood_cashback': 'Cash back',
  'fidelity_cashback': 'Cash back',
  'sofi_cashback': 'Cash back',
  'venmo_cashback': 'Cash back',
  'pnc_cashback': 'Cash back',
  'amazon_cashback': 'Cash back',
  'discover_cashback': 'Cash back',
  'delta_miles': 'SkyMiles',
  'united_miles': 'United',
  'southwest_points': 'Rapid Rewards',
  'aa_miles': 'AAdvantage',
  'marriott_points': 'Bonvoy',
  'hilton_points': 'Hilton',
  'hyatt_points': 'Hyatt',
  'ihg_points': 'IHG',
  'atmos_points': 'Atmos',
  'jetblue_points': 'TrueBlue',
  'onekey_cash': 'OneKeyCash',
  'crypto_cashback': 'Crypto back',
};
const MILE_CURRENCIES = new Set(['capital_one_miles', 'delta_miles', 'united_miles', 'aa_miles']);
// Co-brand airline/hotel points can't be cashed out, so the Cash Value toggle leaves them alone.
const NON_CASHABLE_CURRENCIES = new Set([
  'delta_miles', 'united_miles', 'southwest_points', 'aa_miles',
  'marriott_points', 'hilton_points', 'hyatt_points', 'ihg_points',
  'atmos_points', 'jetblue_points',
]);

const CURRENCY_FULL_NAMES = {
  'delta_miles': 'Delta SkyMiles — redeemable on Delta and SkyTeam partners',
  'united_miles': 'United MileagePlus miles — redeemable on United and Star Alliance partners',
  'southwest_points': 'Southwest Rapid Rewards — fixed-value points on Southwest flights',
  'aa_miles': 'American Airlines AAdvantage miles — redeemable on AA and oneworld partners',
  'marriott_points': 'Marriott Bonvoy points — redeemable at 30+ Marriott brands',
  'hilton_points': 'Hilton Honors points — low value per point, high earn rates',
  'hyatt_points': 'World of Hyatt points — the highest-value hotel currency',
  'ihg_points': 'IHG One Rewards points — Holiday Inn, InterContinental, Kimpton and more',
  'chase_ur': 'Ultimate Rewards — Chase\'s transferable points program',
  'amex_mr': 'Membership Rewards — Amex\'s transferable points program',
  'citi_ty': 'ThankYou Points — Citi\'s transferable points program',
  'bilt_points': 'Bilt Points — transferable points earned on rent and purchases',
  'wells_fargo_pts': 'Wells Fargo Rewards points',
  'usbank_pts': 'US Bank Rewards points',
  'bofa_pts': 'Bank of America Rewards points',
  'capital_one_miles': 'Capital One Miles — transferable to airline and hotel partners',
  'atmos_points': 'Atmos Rewards points — Alaska Airlines and Hawaiian Airlines, plus oneworld partners',
  'jetblue_points': 'JetBlue TrueBlue points — fixed-value points on JetBlue flights',
  'onekey_cash': 'OneKeyCash — spendable like cash on Expedia, Hotels.com and Vrbo',
  'crypto_cashback': 'Rewards paid in cryptocurrency; counted at face value, but the value moves with the coin price',
};

function getCurrencyLabel(currency) {
  const name = CURRENCY_NAMES[currency] || currency;
  if (name === 'Cash back') return 'Cash back';
  const pv = pointsValuations[currency] || 1;
  const unit = MILE_CURRENCIES.has(currency) ? '/mi' : '/pt';
  const fullName = CURRENCY_FULL_NAMES[currency] || '';
  const helpBtn = fullName ? ` <span class="acronym-help" title="${fullName}">?</span>` : '';
  return `${name}${helpBtn} · ${pv}¢${unit}`;
}

// ---- CATEGORY CONFIG ----
// Categories mirror how issuers define bonus earning. Every card in cards.json
// carries a rate for each key; the personalize drawer has an input per key.
const CATEGORIES = [
  { key: 'dining',        label: 'Dining',              emoji: '' },
  { key: 'groceries',     label: 'Groceries',           emoji: '' },
  { key: 'travel',        label: 'Travel',              emoji: '' },
  { key: 'gas',           label: 'Gas & EV charging',   emoji: '' },
  { key: 'streaming',     label: 'Streaming',           emoji: '' },
  { key: 'transit',       label: 'Transit & rideshare', emoji: '' },
  { key: 'online',        label: 'Online shopping',     emoji: '' },
  { key: 'drugstores',    label: 'Drugstores',          emoji: '' },
  { key: 'entertainment', label: 'Entertainment',       emoji: '' },
  // Costco, Sam's, BJ's, Walmart, Target: most grocery bonuses exclude them.
  { key: 'wholesale',     label: 'Warehouse clubs & superstores', emoji: '' },
  { key: 'phone',         label: 'Phone & internet',    emoji: '' },
  { key: 'utilities',     label: 'Home utilities',      emoji: '' },
  { key: 'rent',          label: 'Rent',                emoji: '' },
  { key: 'other',         label: 'Everything Else',     emoji: '' },
];
const CATEGORY_KEYS = CATEGORIES.map(c => c.key);

// Product-change paths issuers commonly offer, limited to targets in our data.
// Used only by the "Keep, downgrade, or cancel?" box in the detail drawer;
// nothing here feeds the ranking. Confirm the path with the issuer before
// calling: they change, and some are offered only on request.
const DOWNGRADE_PATHS = {
  chase_sapphire_reserve: ['chase_sapphire_preferred', 'chase_freedom_unlimited', 'chase_freedom_flex'],
  chase_sapphire_preferred: ['chase_freedom_unlimited', 'chase_freedom_flex'],
  chase_ink_preferred: ['chase_ink_cash'],
  amex_platinum: ['amex_gold', 'amex_green'],
  amex_gold: ['amex_green'],
  amex_blue_cash_preferred: ['amex_blue_cash_everyday'],
  capital_one_venture_x: ['capital_one_venture'],
  citi_strata_premier: ['citi_double_cash'],
  bofa_premium_rewards: ['bofa_travel_rewards', 'bofa_customized_cash'],
  wells_fargo_autograph_journey: ['wells_fargo_autograph'],
  delta_skymiles_platinum: ['delta_skymiles_gold'],
};

// ---- ISSUER LOGO HELPER ----
/** Cards the issuer has closed to new applicants: an optional
 *  `discontinued: "YYYY-MM-DD"` in cards.json. They are left out of the
 *  ranking, the free preview, the stage and the wallet builder, since nobody
 *  can apply. They still appear, unranked, in a section at the bottom of the
 *  table so an existing cardholder can see what theirs earns. */
function isDiscontinued(card) {
  return !!(card && card.discontinued);
}
/** The cards that compete in the ranking: everything still open to apply. */
function rankableCards() { return allCards.filter(c => !isDiscontinued(c)); }
function discontinuedSince(card) {
  const d = new Date(String(card.discontinued) + 'T00:00:00');
  return isNaN(d) ? '' : d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}
function closedBadgeHTML(extraClass = '') {
  return `<span class="closed-badge${extraClass ? ' ' + extraClass : ''}" title="The issuer no longer takes applications for this card">Closed to new applicants</span>`;
}

function issuerInitials(issuer) {
  return issuer.replace(/\(.*?\)/g, '').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
}
function getIssuerLogoHTML(issuer, size = 28) {
  const logoUrl = ISSUER_LOGOS[issuer];
  if (logoUrl) {
    return `<img src="${logoUrl}" alt="${issuer}" width="${size}" height="${size}" style="border-radius:4px; object-fit:contain;" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'"><span class="logo-fallback" style="display:none;width:${size}px;height:${size}px;align-items:center;justify-content:center;font-size:${Math.round(size*0.4)}px">${issuerInitials(issuer)}</span>`;
  }
  return `<span class="logo-fallback" style="font-size:${Math.round(size*0.4)}px">${issuerInitials(issuer)}</span>`;
}

// ---- TIER REWARDS HELPERS (Phase 3) ----
/** Returns { tier, info } for the active tier on this card, or null if no tier program. */
function getActiveTier(card) {
  if (!card.tierRewards) return null;
  const program = card.tierRewards.program;
  const rel = bankRelationships[program];
  if (!rel) return null;
  const tiers = card.tierRewards.tiers;
  // Pick the highest tier the user qualifies for based on their deposit amount.
  // We prefer deposits > 0 → auto-promote to highest qualifying tier; otherwise tierIndex.
  let chosen = tiers[0];
  if (rel.deposits > 0) {
    for (const t of tiers) {
      if (rel.deposits >= t.minDeposit) chosen = t;
    }
  } else {
    chosen = tiers[Math.min(rel.tierIndex, tiers.length - 1)];
  }
  return { tier: chosen, info: card.tierRewards };
}

/** Returns the effective per-category multiplier for this card+category, applying tier boost. */
function getEffectiveMultiplier(card, categoryKey) {
  const baseRate = card.rewards[categoryKey] ?? 1;
  if (baseRate === 0) return 0;   // category the card does not earn on at all
  const active = getActiveTier(card);
  if (!active) return baseRate;
  const { tier, info } = active;
  if (info.boostType === 'absolute' && typeof tier.absoluteRate === 'number') {
    // For cashback cards, the cards.json rewards are in % terms (1x = 1%).
    // Absolute tiers replace ALL category rates with the new flat rate.
    return tier.absoluteRate;
  }
  if (typeof tier.boostMultiplier === 'number') {
    return baseRate * tier.boostMultiplier;
  }
  return baseRate;
}

/** Whether this card is currently using an active (non-base) tier boost. */
function hasActiveBoost(card) {
  const active = getActiveTier(card);
  if (!active) return false;
  if (active.info.boostType === 'absolute') {
    const baseRate = active.info.tiers[0].absoluteRate;
    return active.tier.absoluteRate > baseRate;
  }
  return active.tier.boostMultiplier > 1.0;
}

/** Returns annual opportunity cost across ALL active bank relationships. */
function calcOpportunityCost() {
  let total = 0;
  for (const [program, rel] of Object.entries(bankRelationships)) {
    if (!rel.deposits || rel.deposits <= 0) continue;
    // Find the tier program APY (depositApy) — search any card that uses it
    let depositApy = 0.01;
    for (const c of allCards) {
      if (c.tierRewards && c.tierRewards.program === program) {
        depositApy = c.tierRewards.depositApy || 0.01;
        break;
      }
    }
    const apyDelta = (comparisonApy - depositApy) / 100;
    if (apyDelta <= 0) continue;
    total += rel.deposits * apyDelta;
  }
  return Math.round(total);
}

// ---- CALCULATE ANNUAL VALUE ----
/** Returns dollar value for `spend` at multiplier `mult` with currency valuation `pv` (¢/pt). */
function _earn(spend, mult, pv) { return spend * mult * (pv / 100); }

/**
 * Compute per-category annual reward value, accounting for:
 *  - tier-based reward boosts (BofA, US Bank Smartly)
 *  - per-category spending caps with excess at 1x
 *  - combined caps (e.g. Amex Blue Business Plus 2x up to $50k/yr)
 *  - choose-your-category cards (auto-pick highest-spending eligible)
 *  - rotating quarterly 5% cards (distributed proportionally across categories)
 * Returns: { dining: $X, groceries: $Y, ... }
 */
function calcCardValuePerCategoryFull(card, spending) {
  const pv = pointsValuations[card.currency] || 1;
  const annualSpend = {};
  let totalAnnualSpend = 0;
  for (const cat of CATEGORIES) {
    annualSpend[cat.key] = (spending[cat.key] || 0) * 12;
    totalAnnualSpend += annualSpend[cat.key];
  }

  const map = {};
  for (const cat of CATEGORIES) map[cat.key] = 0;
  const overriddenCats = new Set();

  // Choose-your-category (overrides chosen cats' base rate)
  if (card.chooseYourCategory) {
    const cyc = card.chooseYourCategory;
    const annualCap = cyc.capPerCycle * cyc.cyclesPerYear;
    const eligibleKeys = (cyc.eligibleCategories || CATEGORIES.map(c => c.key))
      .filter(k => (annualSpend[k] || 0) > 0);
    const sorted = [...eligibleKeys].sort((a, b) => annualSpend[b] - annualSpend[a]);
    const topN = sorted.slice(0, cyc.maxCategories || 1);

    let usedCap = 0;
    for (const cat of topN) {
      const remaining = Math.max(0, annualCap - usedCap);
      const cappedSpend = Math.min(annualSpend[cat] || 0, remaining);
      const excess = (annualSpend[cat] || 0) - cappedSpend;
      map[cat] = _earn(cappedSpend, cyc.rate, pv) + _earn(excess, 1, pv);
      usedCap += cappedSpend;
      overriddenCats.add(cat);
    }
    if (cyc.alsoCovers) {
      for (const fixed of cyc.alsoCovers) {
        const cat = fixed.category;
        if (overriddenCats.has(cat)) continue;
        const remaining = cyc.alsoCoversShareCap
          ? Math.max(0, annualCap - usedCap)
          : annualCap;
        const cappedSpend = Math.min(annualSpend[cat] || 0, remaining);
        const excess = (annualSpend[cat] || 0) - cappedSpend;
        map[cat] = _earn(cappedSpend, fixed.rate, pv) + _earn(excess, 1, pv);
        if (cyc.alsoCoversShareCap) usedCap += cappedSpend;
        overriddenCats.add(cat);
      }
    }
  }

  // Combined cap (Amex Blue Business Plus)
  if (card.rewardCapsCombined && !card.chooseYourCategory) {
    const cap = card.rewardCapsCombined;
    const cappedTotal = Math.min(totalAnnualSpend, cap);
    const excessTotal = totalAnnualSpend - cappedTotal;
    if (totalAnnualSpend > 0) {
      for (const cat of CATEGORIES) {
        const share = (annualSpend[cat.key] || 0) / totalAnnualSpend;
        const cappedShare = cappedTotal * share;
        const excessShare = excessTotal * share;
        const mult = getEffectiveMultiplier(card, cat.key);
        map[cat.key] = mult === 0 ? 0 : _earn(cappedShare, mult, pv) + _earn(excessShare, 1, pv);
        overriddenCats.add(cat.key);
      }
    }
  }

  // Base rates (with optional per-category caps)
  for (const cat of CATEGORIES) {
    if (overriddenCats.has(cat.key)) continue;
    const baseMultiplier = getEffectiveMultiplier(card, cat.key);
    const annualCap = card.rewardCaps && card.rewardCaps[cat.key];
    const spend = annualSpend[cat.key] || 0;
    if (annualCap !== undefined && annualCap !== null) {
      const capped = Math.min(spend, annualCap);
      const excess = spend - capped;
      map[cat.key] = _earn(capped, baseMultiplier, pv) + _earn(excess, 1, pv);
    } else {
      map[cat.key] = _earn(spend, baseMultiplier, pv);
    }
  }

  // Rotating quarterly bonus distributed proportionally across categories
  if (card.rotatingBonus && totalAnnualSpend > 0) {
    const rb = card.rotatingBonus;
    const fulfillment = rb.assumedFulfillment != null ? rb.assumedFulfillment : 1.0;
    const annualCappedSpend = (rb.capPerQuarter || 1500) * (rb.quarters || 4) * fulfillment;
    const extraRate = (rb.rate || 5) - 1;
    const totalExtra = _earn(annualCappedSpend, extraRate, pv);
    const earning = CATEGORIES.filter(cat => getEffectiveMultiplier(card, cat.key) > 0);
    const earningSpend = earning.reduce((sum, cat) => sum + (annualSpend[cat.key] || 0), 0);
    for (const cat of earning) {
      const share = earningSpend > 0 ? (annualSpend[cat.key] || 0) / earningSpend : 0;
      map[cat.key] = (map[cat.key] || 0) + totalExtra * share;
    }
  }

  return map;
}

function calcAnnualValue(card, spending) {
  const map = calcCardValuePerCategoryFull(card, spending);
  let total = 0;
  for (const cat of CATEGORIES) total += map[cat.key] || 0;
  return Math.round(total);
}

// ---- CREDIT REALIZATION ----
// Statement credits are not cash: most come with restrictions (monthly drips,
// portal-only bookings, single merchants) that keep typical cardholders from
// extracting full face value. Each credit has a `type` in cards.json and is
// discounted by how hard it is to use in practice. A per-credit `utilization`
// field overrides the type default.
const CREDIT_REALIZATION = {
  automatic: 1.0,  // posts by itself (anniversary miles)
  flexible:  0.9,  // broad category, book anywhere (CSR travel credit)
  drip:      0.6,  // monthly/quarterly use-it-or-lose-it at common merchants
  portal:    0.5,  // must book through the issuer's travel portal
  coupon:    0.3,  // niche merchant you may not shop at anyway
};

const CREDIT_TYPE_LABELS = {
  automatic: 'Automatic',
  flexible:  'Flexible',
  drip:      'Monthly drip',
  portal:    'Portal only',
  coupon:    'Merchant coupon',
};

function creditRealisticValue(credit) {
  const rate = credit.utilization != null
    ? credit.utilization
    : (CREDIT_REALIZATION[credit.type] != null ? CREDIT_REALIZATION[credit.type] : 1);
  return Math.round(credit.value * rate);
}

/** Face value of all credits — what the issuer advertises. */
function calcTotalCredits(card) {
  if (!card.credits || !Array.isArray(card.credits)) return 0;
  return card.credits.reduce((sum, c) => sum + c.value, 0);
}

/** Realistic value of all credits after discounting for restrictions. */
function calcRealisticCredits(card) {
  if (!card.credits || !Array.isArray(card.credits)) return 0;
  return card.credits.reduce((sum, c) => sum + creditRealisticValue(c), 0);
}

function calcNetValue(card, spending) {
  const annualValue = calcAnnualValue(card, spending);
  const totalCredits = calcRealisticCredits(card);
  const membershipCost = card.membershipRequired ? card.membershipRequired.cost : 0;
  return annualValue + totalCredits - card.annualFee - membershipCost;
}

/** Net value with opportunity cost subtracted. Only differs from calcNetValue if the card uses an active tier. */
function calcTrueNetValue(card, spending) {
  const net = calcNetValue(card, spending);
  if (!hasActiveBoost(card)) return net;
  return net - calcOpportunityCost();
}

/** Everything the card gives back before the fee: rewards + realistic credits. */
function calcTotalValue(card, spending) {
  return calcAnnualValue(card, spending) + calcRealisticCredits(card);
}

/** Effective rate: net value (rewards + credits - fee) as a % of what you spend.
 *  Includes the annual fee, so this always orders the same way as net value. */
function calcEffectiveRate(card, spending) {
  const totalSpend = Object.values(spending).reduce((a, b) => a + b, 0) * 12;
  if (totalSpend === 0) return 0;
  return ((calcNetValue(card, spending) / totalSpend) * 100).toFixed(2);
}

/** Rewards-only earn rate, ignoring fee and credits. Shown as secondary detail
 *  for comparing raw earning power between cards. */
function calcRewardsRate(card, spending) {
  const totalSpend = Object.values(spending).reduce((a, b) => a + b, 0) * 12;
  if (totalSpend === 0) return 0;
  return ((calcAnnualValue(card, spending) / totalSpend) * 100).toFixed(2);
}

// ---- SORT CARDS ----
function sortCards(cards, sortBy, spending) {
  return [...cards].sort((a, b) => {
    switch (sortBy) {
      case 'net-value':
        return calcNetValue(b, spending) - calcNetValue(a, spending);
      case 'effective-rate':
        // Compare unrounded: the displayed rate is rounded to 2dp, so sorting on it
        // would tie cards whose net values actually differ. Spend is the same divisor
        // for every card, so ordering by net value is exactly ordering by rate.
        return calcNetValue(b, spending) - calcNetValue(a, spending);
      case 'annual-value':
        return calcAnnualValue(b, spending) - calcAnnualValue(a, spending);
      case 'credits':
        return calcRealisticCredits(b) - calcRealisticCredits(a);
      case 'fee-low': {
        const feeA = a.annualFee + (a.membershipRequired ? a.membershipRequired.cost : 0);
        const feeB = b.annualFee + (b.membershipRequired ? b.membershipRequired.cost : 0);
        return feeA - feeB;
      }
      case 'fee-high': {
        const feeA2 = a.annualFee + (a.membershipRequired ? a.membershipRequired.cost : 0);
        const feeB2 = b.annualFee + (b.membershipRequired ? b.membershipRequired.cost : 0);
        return feeB2 - feeA2;
      }
      case 'name':
        return a.name.localeCompare(b.name);
      default:
        return calcNetValue(b, spending) - calcNetValue(a, spending);
    }
  });
}

// ---- FILTER CARDS ----
function filterCards(cards, filter) {
  if (filter === 'all') return cards;
  return cards.filter(c => c.tags.includes(filter));
}

// ---- SEARCH CARDS ----
function searchCards(cards, query) {
  if (!query) return cards;
  const q = query.toLowerCase();
  return cards.filter(c =>
    c.name.toLowerCase().includes(q) ||
    c.issuer.toLowerCase().includes(q) ||
    (c.bestFor && c.bestFor.toLowerCase().includes(q)) ||
    c.tags.some(t => t.toLowerCase().includes(q))
  );
}

// ---- COLUMN DEFINITIONS ----
const COLUMN_TOOLTIPS = {
  'effective-rate': 'What you keep back on every dollar you spend, after the annual fee is paid for. A 3% rate means $100 of spending returns $3 net. Because the fee is included, this ranks cards in the same order as Net Value. Hover any rate to see the rewards-only figure before fees.',
  'annual-value': 'The rewards this card earns in a year, based on your spending in each category at the card\'s published rates. Points and miles are converted to dollars at the valuation selected above. Statement credits are counted separately.',
  'credits': 'What the card\'s annual statement credits are realistically worth to you. Issuers advertise these at face value; we discount each one by how difficult it is to use in practice. Hover any figure to see the advertised amount.',
  'fee': 'The annual fee, plus any membership you must hold to carry the card (a Costco membership, for example). Subtracted in full from Net Value.',
  'net-value': 'What this card is worth to you over a year: rewards earned, plus realistic credit value, minus the annual fee. Every figure in the row reconciles to this number.',
};

const DATA_COLUMNS = [
  { key: 'effective-rate', thClass: 'th-rate',    label: 'Eff. Rate',  sortKeys: ['effective-rate'] },
  { key: 'annual-value',   thClass: 'th-earned',  label: 'Earned/yr',  sortKeys: ['annual-value'] },
  { key: 'credits',        thClass: 'th-credits', label: 'Credits',    sortKeys: ['credits'] },
  { key: 'fee',            thClass: 'th-fee',     label: 'Fee',        sortKeys: ['fee-low', 'fee-high'] },
  { key: 'net-value',      thClass: 'th-net',     label: 'Net Value',  sortKeys: ['net-value'] },
];

function getOrderedColumns(sortBy) {
  const netCol = DATA_COLUMNS.find(c => c.key === 'net-value');
  const sortedCol = DATA_COLUMNS.find(c => c.sortKeys.includes(sortBy));

  // If sorting by net value or no match, put net value first then the rest
  if (!sortedCol || sortedCol.key === 'net-value') {
    return [netCol, ...DATA_COLUMNS.filter(c => c.key !== 'net-value')];
  }

  // Otherwise: sorted column first, net value second, then the rest
  const rest = DATA_COLUMNS.filter(c => c.key !== sortedCol.key && c.key !== 'net-value');
  return [sortedCol, netCol, ...rest];
}

function renderTableHead(sortBy) {
  const cols = getOrderedColumns(sortBy);
  const thead = document.getElementById('cardTableHead');
  thead.innerHTML = `<tr>
    <th class="th-rank">#</th>
    <th class="th-card">Card</th>
    ${cols.map(c => `<th class="${c.thClass}">${c.label} <span class="col-help" data-col="${c.key}" title="${COLUMN_TOOLTIPS[c.key]}">?</span></th>`).join('')}
    <th class="th-apply">Apply</th>
    <th class="th-compare">Compare</th>
  </tr>`;

  // Bind column help tooltips
  thead.querySelectorAll('.col-help').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const key = btn.dataset.col;
      const col = DATA_COLUMNS.find(c => c.key === key);
      document.getElementById('colHelpTitle').textContent = col.label;
      document.getElementById('colHelpText').textContent = COLUMN_TOOLTIPS[key];
      document.getElementById('colHelpPopover').classList.add('open');
    });
  });
}

// ---- RENDER CARD LIST ----
/* ========== WALLET BUILDER (Phase 2) ========== */

let walletMode = 2; // 1, 2, 3, 4, or 'max'

/** Compute per-category dollar value for a card given a spending profile.
 *  Delegates to calcCardValuePerCategoryFull which handles tier boosts, caps,
 *  choose-your-category, and rotating bonuses. */
function calcCardValuePerCategory(card, spending) {
  return calcCardValuePerCategoryFull(card, spending);
}

/** Compute total wallet value for a list of cards (uses best card per category).
 *  Subtracts opportunity cost ONCE per wallet, not per card.
 */
function calcWalletValue(cards, spending) {
  if (!cards.length) {
    return { netValue: -Infinity, annualValue: 0, fees: 0, credits: 0,
             oppCost: 0, trueNetValue: -Infinity, assignments: {}, anyBoost: false };
  }
  const perCard = cards.map(c => ({ card: c, values: calcCardValuePerCategory(c, spending) }));
  const assignments = {};
  let annualValue = 0;
  for (const cat of CATEGORIES) {
    let bestEntry = perCard[0];
    let bestVal = bestEntry.values[cat.key];
    for (let i = 1; i < perCard.length; i++) {
      if (perCard[i].values[cat.key] > bestVal) {
        bestVal = perCard[i].values[cat.key];
        bestEntry = perCard[i];
      }
    }
    assignments[cat.key] = bestEntry.card.id;
    annualValue += bestVal;
  }
  const credits = cards.reduce((s, c) => s + calcRealisticCredits(c), 0);
  const fees = cards.reduce((s, c) =>
    s + c.annualFee + (c.membershipRequired ? c.membershipRequired.cost : 0), 0);
  const netValue = Math.round(annualValue + credits - fees);

  // Opportunity cost: subtract ONCE if any card in the wallet uses an active tier.
  const anyBoost = cards.some(hasActiveBoost);
  const oppCost = anyBoost ? calcOpportunityCost() : 0;
  const trueNetValue = netValue - oppCost;

  return {
    netValue,
    annualValue: Math.round(annualValue),
    fees,
    credits,
    oppCost,
    trueNetValue,
    anyBoost,
    assignments,
  };
}

/** Greedy multi-card optimizer. Returns { cards, ...result }. Optimizes on trueNetValue
 *  (which equals netValue when no tier program is active). */
function optimizeWallet(pool, spending, maxCards) {
  const isMax = maxCards === 'max';
  const limit = isMax ? pool.length : Math.max(1, +maxCards);
  const wallet = [];
  let result = { netValue: -Infinity, trueNetValue: -Infinity,
                 annualValue: 0, fees: 0, credits: 0, oppCost: 0,
                 anyBoost: false, assignments: {} };

  while (wallet.length < limit) {
    let bestCandidate = null;
    let bestResult = null;
    for (const candidate of pool) {
      if (wallet.includes(candidate)) continue;
      const trial = [...wallet, candidate];
      const r = calcWalletValue(trial, spending);
      if (bestResult === null || r.trueNetValue > bestResult.trueNetValue) {
        bestResult = r;
        bestCandidate = candidate;
      }
    }
    if (!bestCandidate) break;
    // Stop if no improvement (only after the first card; first card is the seed)
    if (wallet.length > 0 && bestResult.trueNetValue <= result.trueNetValue) break;
    wallet.push(bestCandidate);
    result = bestResult;
  }
  return { cards: wallet, ...result };
}

/** Render the wallet builder section. */
function renderWalletBuilder() {
  const root = document.getElementById('walletResult');
  if (!root) return;
  if (!allCards.length) { root.innerHTML = ''; return; }

  // The optimizer names the exact best cards — that's the paid answer.
  if (PAYWALL.enabled && !isLicensed()) {
    root.innerHTML = `
      <div class="wallet-locked">
        <span class="wallet-locked-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></span>
        <p class="wallet-locked-title">The wallet builder picks the best 1 to 4 cards to carry together, and tells you which one to use for each purchase.</p>
        <p class="wallet-locked-sub">The card names are part of the unlock.</p>
        <button type="button" class="wallet-locked-btn" onclick="showGate('pay')">Unlock for ${currentPrice()}</button>
      </div>`;
    return;
  }

  const wallet = optimizeWallet(rankableCards(), currentSpending, walletMode);
  const single = optimizeWallet(rankableCards(), currentSpending, 1);
  const marginalGain = wallet.netValue - single.netValue;

  // Build per-card "use for" list
  const cardCategoryMap = {};
  wallet.cards.forEach(c => { cardCategoryMap[c.id] = []; });
  for (const cat of CATEGORIES) {
    const cardId = wallet.assignments[cat.key];
    if (cardCategoryMap[cardId]) cardCategoryMap[cardId].push(cat);
  }

  // "Use for" lists where a card actually earns a bonus. Categories with no
  // spending (every card ties at $0, so they fall to card 1) and 0x categories
  // read like bugs; 1x categories are the same on any card in the wallet.
  // A card with no bonus category still lists its 1x spending, so it never
  // looks idle when it isn't.
  let anyHidden = false;
  const usesFor = c => {
    const rate = cat => getEffectiveMultiplier(c, cat.key);
    const spent = cardCategoryMap[c.id].filter(cat => (Number(currentSpending[cat.key]) || 0) > 0 && rate(cat) > 0);
    const bonus = spent.filter(cat => rate(cat) > 1);
    if (bonus.length && bonus.length < spent.length) anyHidden = true;
    return bonus.length ? bonus : spent;
  };

  const cardsHtml = wallet.cards.map((c, idx) => {
    const cats = usesFor(c);
    const totalFee = c.annualFee + (c.membershipRequired ? c.membershipRequired.cost : 0);
    const feeBadge = totalFee === 0 ? '<span class="wallet-card-fee no-fee">$0/yr</span>'
                                    : `<span class="wallet-card-fee">$${totalFee}/yr</span>`;
    return `
      <div class="wallet-card" data-card-id="${c.id}" tabindex="0" role="button"
           aria-label="View details for ${c.name}">
        <div class="wallet-card-header">
          <span class="wallet-card-num">${idx + 1}</span>
          <span class="wallet-card-thumb">${cardFaceHTML(c.id, 0, c.name)}</span>
          <div class="wallet-card-id">
            <span class="wallet-card-name">${c.name}</span>
            <span class="wallet-card-issuer">${c.issuer}</span>
            ${isDiscontinued(c) ? closedBadgeHTML('closed-badge-sm') : ''}
          </div>
          ${feeBadge}
        </div>
        <div class="wallet-card-uses">
          <span class="wallet-uses-label">Use for:</span>
          ${cats.length === 0
            ? '<span class="wallet-uses-empty">kept for credits and perks</span>'
            : cats.map(cat => {
                const rate = getEffectiveMultiplier(c, cat.key);
                const baseRate = c.rewards[cat.key] ?? 1;
                const isBoosted = hasActiveBoost(c) && rate !== baseRate;
                const rateLabel = isBoosted
                  ? `<em class="boosted">${(+rate.toFixed(2))}x ↑</em>`
                  : `<em>${rate}x</em>`;
                return `<span class="wallet-use-chip">${cat.label} ${rateLabel}</span>`;
              }).join('')
          }
        </div>
      </div>
    `;
  }).join('');

  const trueNetVsNetDiffer = wallet.anyBoost && wallet.oppCost !== 0;
  const summaryHtml = `
    <div class="wallet-summary">
      <div class="wallet-net-row">
        <span class="wallet-net-label">Wallet net value</span>
        <span class="wallet-net-value">${wallet.netValue >= 0 ? '+' : ''}$${wallet.netValue.toLocaleString()}/yr</span>
      </div>
      ${trueNetVsNetDiffer ? `
        <div class="wallet-true-net-row ${wallet.trueNetValue < 0 ? 'is-negative' : ''}">
          <span class="wallet-net-label">After opportunity cost (−$${wallet.oppCost.toLocaleString()})</span>
          <span class="wallet-true-net-value">${wallet.trueNetValue >= 0 ? '+' : ''}$${wallet.trueNetValue.toLocaleString()}/yr</span>
        </div>
        ${wallet.trueNetValue < 0 ? `
          <div class="wallet-warning">
            Your tier deposits cost more in opportunity cost than this wallet earns. Lower your deposits or raise your comparison APY.
          </div>` : ''}
      ` : ''}
      ${wallet.cards.length > 1 ? `
        <div class="wallet-comparison">
          ${marginalGain > 0
            ? `<span class="wallet-gain">+$${marginalGain.toLocaleString()}</span> better than the best single card`
            : `Same value as the best single card. Try fewer cards.`}
        </div>` : `
        <div class="wallet-comparison">Single-card mode. Try 2, 3 or 4 cards to see if you can do better.</div>
      `}
    </div>
  `;

  const usesNote = anyHidden && wallet.cards.length > 1
    ? '<p class="wallet-uses-note">Anything not listed earns 1x or less on these cards, so any of them will do.</p>'
    : '';
  root.innerHTML = `<div class="wallet-cards-grid${wallet.cards.length === 4 ? ' four' : ''}">${cardsHtml}</div>${usesNote}${summaryHtml}`;

  // Wire clicks/keys to open detail drawer
  root.querySelectorAll('.wallet-card').forEach(el => {
    const cardId = el.dataset.cardId;
    const card = allCards.find(c => c.id === cardId);
    if (!card) return;
    el.addEventListener('click', () => openDetail(card));
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(card); }
    });
  });
}

function setWalletMode(mode) {
  walletMode = mode;
  document.querySelectorAll('.wallet-mode-btn').forEach(b => {
    b.classList.toggle('active', String(b.dataset.n) === String(mode));
  });
  renderWalletBuilder();
}

/* ========== END WALLET BUILDER ========== */

function renderCards() {
  let results = filterCards(allCards, currentFilter);
  results = searchCards(results, currentSearch);
  const sorted = sortCards(results, currentSort, currentSpending);
  const ranked = sorted.filter(c => !isDiscontinued(c));
  const closed = sorted.filter(isDiscontinued);
  const list = document.getElementById('cardList');
  const count = document.getElementById('resultsCount');
  count.textContent = `${ranked.length} card${ranked.length !== 1 ? 's' : ''}`;

  renderTableHead(currentSort);
  const orderedCols = getOrderedColumns(currentSort);

  list.innerHTML = '';

  if (ranked.length === 0 && closed.length === 0) {
    list.innerHTML = `<tr><td colspan="9" class="loading-state"><p>No cards match your search.</p></td></tr>`;
    return;
  }

  const lockedIds = getLockedCardIds();

  [...ranked, ...closed].forEach((card, idx) => {
    const isClosed = isDiscontinued(card);
    const rank = isClosed ? '–' : idx + 1;

    // Closed cards sit unranked below the ranking, under their own heading.
    if (isClosed && idx === ranked.length) {
      const head = document.createElement('tr');
      head.className = 'closed-section-row';
      head.innerHTML = `<td colspan="9"><strong>No longer open to new applicants</strong> These cards aren't ranked because you can't apply for them. If you already have one, tap it to see what it earns.</td>`;
      list.appendChild(head);
    }

    // Paid tier: the top cards keep their real dollar columns (the tease) but
    // identity, apply link, detail, and compare stay locked until licensed.
    if (lockedIds.has(card.id)) {
      const netValueL = calcNetValue(card, currentSpending);
      const annualValueL = calcAnnualValue(card, currentSpending);
      const realisticCreditsL = calcRealisticCredits(card);
      const totalFeeL = card.annualFee + (card.membershipRequired ? card.membershipRequired.cost : 0);
      const effectiveRateL = calcEffectiveRate(card, currentSpending);
      const netClassL = netValueL >= 0 ? 'positive' : 'negative';
      const netDisplayL = netValueL >= 0 ? `+$${netValueL.toLocaleString()}` : `-$${Math.abs(netValueL).toLocaleString()}`;
      const orderedColsL = getOrderedColumns(currentSort);
      const cellMapL = {
        'effective-rate': `<td class="td-rate"><span class="rate-pct">${effectiveRateL}%</span></td>`,
        'annual-value': `<td class="td-earned">$${annualValueL.toLocaleString()}</td>`,
        'credits': `<td class="td-credits">${realisticCreditsL > 0 ? `~$${realisticCreditsL.toLocaleString()}` : '—'}</td>`,
        'fee': `<td class="td-fee">${totalFeeL === 0 ? '<span class="no-fee">$0</span>' : `−$${totalFeeL.toLocaleString()}`}</td>`,
        'net-value': `<td class="td-net ${netClassL}">${netDisplayL}</td>`,
      };
      const elL = document.createElement('tr');
      elL.className = 'card-row row-locked';
      elL.innerHTML = `
        <td class="td-rank"><span>${rank}</span></td>
        <td class="td-card">
          <div class="card-identity">
            <span class="card-thumb">${lockedCardHTML(rank, netValueL)}</span>
            <div>
              <span class="card-name locked-name">█████ ████████</span>
              <span class="card-issuer">Unlock to see this card</span>
            </div>
          </div>
        </td>
        ${orderedColsL.map(c => cellMapL[c.key]).join('')}
        <td class="td-apply"><button type="button" class="apply-link locked-cta">Unlock</button></td>
        <td class="td-compare"></td>
      `;
      elL.addEventListener('click', () => showGate('pay'));
      list.appendChild(elL);
      return;
    }

    const annualValue = calcAnnualValue(card, currentSpending);
    const netValue = calcNetValue(card, currentSpending);
    const effectiveRate = calcEffectiveRate(card, currentSpending);
    const rewardsRate = calcRewardsRate(card, currentSpending);
    const isCompared = compareList.includes(card.id);

    const rankLabel = rank;

    const totalFee = card.annualFee + (card.membershipRequired ? card.membershipRequired.cost : 0);
    const feeDisplay = totalFee === 0 ? '<span class="no-fee">$0</span>' : `−$${totalFee.toLocaleString()}`;

    const faceCredits = calcTotalCredits(card);
    const realisticCredits = calcRealisticCredits(card);
    const netClass = netValue >= 0 ? 'positive' : 'negative';
    const netDisplay = netValue >= 0 ? `+$${netValue.toLocaleString()}` : `-$${Math.abs(netValue).toLocaleString()}`;
    // Credits get their own column so the row reads as an equation:
    // Earned + Credits − Fee = Net Value.
    // Reads top to bottom as "~$1,325 of $2,394 used".
    const creditsDisplay = faceCredits > 0
      ? `<span class="credits-real" title="Advertised at $${faceCredits.toLocaleString()}/yr. We count ~$${realisticCredits.toLocaleString()}, discounted for monthly expiry, booking-portal requirements, and single-merchant restrictions.">${realisticCredits < faceCredits ? '~' : ''}$${realisticCredits.toLocaleString()}<span class="credits-face-inline">${realisticCredits < faceCredits ? `of $${faceCredits.toLocaleString()} used` : 'full value'}</span></span>`
      : '<span class="credits-none">—</span>';

    // Build cell HTML map
    const cellMap = {
      'effective-rate': `<td class="td-rate" title="${rewardsRate}% on rewards alone, before the annual fee${faceCredits > 0 ? ' and credits' : ''}">
        <span class="rate-pct">${effectiveRate}%</span>
        <span class="rate-type">${getCurrencyLabel(card.currency)}</span>
      </td>`,
      'annual-value': `<td class="td-earned">$${annualValue.toLocaleString()}</td>`,
      'credits': `<td class="td-credits">${creditsDisplay}</td>`,
      'fee': `<td class="td-fee">${feeDisplay}</td>`,
      'net-value': `<td class="td-net ${netClass}">${netDisplay}</td>`,
    };

    const el = document.createElement('tr');
    el.className = `card-row${isCompared ? ' selected' : ''}`;
    el.dataset.id = card.id;
    el.innerHTML = `
      <td class="td-rank"><span>${rankLabel}</span></td>
      <td class="td-card">
        <div class="card-identity">
          <span class="card-thumb">${cardFaceHTML(card.id, 0, card.name)}</span>
          <div>
            <span class="card-name">${card.name}</span>
            <span class="card-issuer">${card.issuer}</span>
          </div>
        </div>
      </td>
      ${orderedCols.map(c => cellMap[c.key]).join('')}
      <td class="td-apply">${isDiscontinued(card) ? closedBadgeHTML() : `<a href="${card.applyUrl}" target="_blank" rel="noopener" class="apply-link" data-card-id="${card.id}" data-card-name="${card.name}" data-card-issuer="${card.issuer}" data-apply-location="table" onclick="event.stopPropagation()">Apply</a>`}</td>
      <td class="td-compare"><input type="checkbox" class="compare-check" title="Add to compare" aria-label="Compare ${escHTML(card.name)}" ${isCompared ? 'checked' : ''} /></td>
    `;

    el.addEventListener('click', (e) => {
      if (e.target.type === 'checkbox') {
        toggleCompare(card.id, e.target.checked);
        return;
      }
      openDetail(card);
    });

    el.querySelector('.compare-check').addEventListener('change', (e) => {
      toggleCompare(card.id, e.target.checked);
    });

    list.appendChild(el);
  });

  // Keep wallet builder in sync with the latest spending/valuations
  renderWalletBuilder();
  updateHeroArt();
}

/* ========== SHOWROOM STAGE + RAIL ========== */
// The hero is a stage: the selected rank in front, the next four fanned behind
// it (left, right, far left, far right). Locked cards are embossed with their
// value; free and unlocked ones are the real cards. The rail under it lists the
// top six. Both always rank ALL cards, whatever the table's filter or search.
const STAGE_POS = ['c-main', 'c-l1', 'c-r1', 'c-l2', 'c-r2'];
const STAGE_ISSUER_SHORT = {
  'American Express': 'Amex', 'Chase (Amazon)': 'Amazon', 'Wells Fargo (Bilt)': 'Bilt', 'Goldman Sachs (Apple)': 'Apple',
  'Robinhood (Coastal Community Bank)': 'Robinhood', 'SoFi (The Bank of Missouri)': 'SoFi', 'Synchrony (Venmo)': 'Venmo',
  'Elan Financial (Fidelity)': 'Fidelity', 'Alliant Credit Union': 'Alliant',
  'Bank of America (Alaska/Hawaiian)': 'Bank of America', 'Barclays (JetBlue)': 'Barclays', 'Column N.A. (Bilt)': 'Bilt',
  'First Electronic Bank (Coinbase / Cardless)': 'Coinbase', 'First Electronic Bank (Rakuten / Imprint)': 'Rakuten',
  'Navy Federal Credit Union': 'Navy Federal', 'PenFed Credit Union': 'PenFed', 'Synchrony (PayPal)': 'PayPal',
  "Synchrony (Sam's Club)": "Sam's Club", 'Synchrony (Walmart OnePay)': 'OnePay', 'TD Bank (Target)': 'Target',
  'US Bank (Amazon)': 'U.S. Bank', 'WebBank (Gemini)': 'Gemini', 'Wells Fargo (Expedia)': 'Wells Fargo',
};
let stageIndex = 0;          // 0-based rank of the card in front
let stageTopId = null;       // a new #1 means a new ranking: start over at #1
let stageReady = false;      // first render places cards without animating
const stageEls = new Map();  // card id -> slot element on stage

function escHTML(str) {
  return String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function fmtNet(v) { return `${v >= 0 ? '+' : '-'}$${Math.abs(Math.round(v)).toLocaleString()}`; }
function stageRanked() { return sortCards(rankableCards(), 'net-value', currentSpending); }
function issuerShort(issuer) { return STAGE_ISSUER_SHORT[issuer] || issuer.replace(/\s*\(.*\)\s*/, ''); }

/** Called by renderCards() on every re-rank, unlock, and valuation change. */
function updateHeroArt() {
  if (!allCards.length) return;
  const ranked = stageRanked();
  if (ranked[0] && ranked[0].id !== stageTopId) { stageTopId = ranked[0].id; stageIndex = 0; }
  stageIndex = Math.min(Math.max(0, stageIndex), ranked.length - 1);
  const lockedIds = getLockedCardIds();
  renderStage(ranked, lockedIds);
  renderRail(ranked, lockedIds);
  renderHeaderUnlock();
  renderPaidCopy(ranked.length);
}

/** Copy that sells the unlock reads wrong to someone who has paid. */
function renderPaidCopy(count) {
  const licensed = !PAYWALL.enabled || isLicensed();
  const title = document.getElementById('heroTitle');
  if (title) {
    title.innerHTML = !licensed
      ? 'Your credit card is costing you <em>$500+ a year.</em>'
      : isPersonalized
        ? `All ${count}, ranked for <em>your spending.</em>`
        : 'Unlocked. Now rank them for <em>your spending.</em>';
  }
  const access = document.getElementById('howAccess');
  if (access) {
    access.textContent = licensed
      ? 'Your unlock covers the top 3, the full list and the wallet builder. To unlock another browser, paste the license key from your receipt email.'
      : `Ranks 4 and 5 are free to see. The top 3, the full list and the wallet builder are a one-time ${currentPrice()} unlock.`;
  }
}

function setStage(i) {
  const ranked = stageRanked();
  const next = Math.min(Math.max(0, i), ranked.length - 1);
  if (next === stageIndex) return;
  stageIndex = next;
  renderStage(ranked, getLockedCardIds());
  document.querySelectorAll('#rail .tile[data-rank]').forEach(t => t.classList.toggle('sel', +t.dataset.rank === stageIndex + 1));
}

function renderStage(ranked, lockedIds) {
  const flow = document.getElementById('flow');
  if (!flow) return;
  flow.querySelectorAll('.slot:not([data-id])').forEach(el => el.remove());   // static first-paint cards

  const want = new Map();
  STAGE_POS.forEach((pos, d) => {
    const card = ranked[stageIndex + d];
    if (card) want.set(card.id, { card, rank: stageIndex + d + 1, pos });
  });
  const rankOf = id => ranked.findIndex(c => c.id === id);

  // Leaving: a card we stepped past lifts off the front, the rest sink to the back.
  stageEls.forEach((el, id) => {
    if (want.has(id)) return;
    el.className = 'slot ' + (rankOf(id) < stageIndex ? 'c-out' : 'c-back');
    el.setAttribute('aria-hidden', 'true');
    stageEls.delete(id);
    setTimeout(() => { if (!stageEls.has(id)) el.remove(); }, 520);
  });

  want.forEach(({ card, rank, pos }, id) => {
    let el = stageEls.get(id);
    if (!el) {
      el = document.createElement('div');
      el.dataset.id = id;
      if (stageReady) {   // arrive from where it would come from, then glide in
        el.className = 'slot ' + (rank - 1 < stageIndex ? 'c-out' : 'c-back');
        flow.appendChild(el);
        void el.offsetWidth;
      } else {
        flow.appendChild(el);
      }
      stageEls.set(id, el);
    }
    const locked = lockedIds.has(id);
    el.innerHTML = locked ? lockedCardHTML(rank, calcNetValue(card, currentSpending)) : cardFaceHTML(card.id, 0, card.name);
    el.dataset.rank = rank;
    el.className = 'slot ' + pos;
    el.setAttribute('aria-hidden', 'true');   // the readout below speaks for the stage
  });
  stageReady = true;

  // Readout and buttons describe the card in front.
  const card = ranked[stageIndex];
  if (!card) return;
  const rank = stageIndex + 1;
  const locked = lockedIds.has(card.id);
  const net = calcNetValue(card, currentSpending);
  const earned = calcAnnualValue(card, currentSpending);
  const credits = calcRealisticCredits(card);
  const fee = card.annualFee + (card.membershipRequired ? card.membershipRequired.cost : 0);
  const monthly = Object.values(currentSpending).reduce((a, b) => a + (Number(b) || 0), 0);
  const plain = Math.round(monthly * 12 * 0.01);
  document.getElementById('stageWho').innerHTML = locked
    ? `Your #${rank} of ${ranked.length} · unlock to see which card it is`
    : `Your #${rank} of ${ranked.length} · <b>${escHTML(card.name)}</b>${isDiscontinued(card) ? ' · <span class="closed-inline">closed to new applicants</span>' : ''}`;
  document.getElementById('stageBig').innerHTML = `${fmtNet(net)}<small>a year</small>`;
  document.getElementById('stageMath').textContent =
    `$${earned.toLocaleString()} in rewards · ${credits > 0 ? `about $${credits.toLocaleString()} in credits you'd use` : 'no statement credits'} · $${fee.toLocaleString()} annual fee · a basic 1% card would earn $${plain.toLocaleString()}`;

  const licensed = !PAYWALL.enabled || isLicensed();
  const apply = document.getElementById('stageApply');
  const see = document.getElementById('stageSeeMath');
  const mine = document.getElementById('btnPersonalize');
  const unlock = document.getElementById('stageUnlock');
  see.hidden = locked;
  apply.hidden = locked || isDiscontinued(card);   // no Apply for a card nobody can apply for
  if (!locked) {
    apply.href = card.applyUrl;
    apply.textContent = `Apply at ${issuerShort(card.issuer)}`;
    apply.dataset.cardId = card.id;
    apply.dataset.cardName = card.name;
    apply.dataset.cardIssuer = card.issuer;
  }
  mine.hidden = !locked && !licensed;   // a free card before paying: Apply, See the math, Unlock
  mine.textContent = isPersonalized ? 'Change my spending' : 'Rank for my spending';
  unlock.hidden = licensed;
  unlock.textContent = `Unlock all ${ranked.length} · ${currentPrice()}`;
  // The solid button is the next step. Paid but still on average spending,
  // that's entering their own: their own number is what the unlock is for.
  [apply, mine].forEach(b => b.classList.remove('dark'));
  (locked || (licensed && !isPersonalized) ? mine : apply).classList.add('dark');

  document.getElementById('flowPrev').disabled = stageIndex === 0;
  document.getElementById('flowNext').disabled = stageIndex >= ranked.length - 1;
}

function renderRail(ranked, lockedIds) {
  const rail = document.getElementById('rail');
  if (!rail) return;
  // The stage shows one card at a time; the rail's job is the gaps between them.
  const topNet = ranked.length ? calcNetValue(ranked[0], currentSpending) : 0;
  rail.innerHTML = ranked.slice(0, 6).map((c, i) => {
    const rank = i + 1;
    const locked = lockedIds.has(c.id);
    const net = calcNetValue(c, currentSpending);
    const name = c.name.replace('American Express', 'Amex');
    const gap = Math.round(topNet - net);
    const vs = rank === 1 ? (locked ? 'top value' : 'your #1') : gap > 0 ? `−$${gap.toLocaleString()} vs #1` : 'ties #1';
    return `<button type="button" class="tile${i === stageIndex ? ' sel' : ''}" data-rank="${rank}"
        aria-label="${locked ? `Rank ${rank}, ${fmtNet(net)} a year, locked` : `Rank ${rank}, ${escHTML(c.name)}, ${fmtNet(net)} a year`}">
      ${locked ? lockedCardHTML(rank, net) : cardFaceHTML(c.id, 0, c.name)}
      <span class="meta">
        <span class="nm">${locked ? `#${rank} · locked` : escHTML(name)}</span>
        <span class="vs">${locked ? '' : `<b>${fmtNet(net)}</b> · `}${vs}</span>
      </span>
    </button>`;
  }).join('') + `<a class="tile more" href="#cardTable">View all ${ranked.length}</a>`;
}

function renderHeaderUnlock() {
  const pill = document.getElementById('navUnlock');
  if (!pill) return;
  const licensed = !PAYWALL.enabled || isLicensed();
  pill.textContent = licensed ? 'Unlocked' : `Unlock · ${currentPrice()}`;
  pill.classList.toggle('pill-dark', !licensed);
  pill.classList.toggle('pill-ok', licensed);
  pill.disabled = licensed;
}

/** Tap the front card: its math if visible, the unlock if not. Tap any other card: bring it forward. */
function stageCardAction(rankIdx) {
  if (rankIdx !== stageIndex) { setStage(rankIdx); return; }
  const card = stageRanked()[stageIndex];
  if (card) openDetail(card);   // openDetail sends locked cards to the unlock step
}

function bindStage() {
  const flow = document.getElementById('flow');
  if (!flow) return;
  let swipeX = null, swiped = false;
  flow.addEventListener('pointerdown', e => { swipeX = e.clientX; swiped = false; });
  flow.addEventListener('pointerup', e => {
    if (swipeX === null) return;
    const dx = e.clientX - swipeX;
    swipeX = null;
    if (Math.abs(dx) > 40) { swiped = true; setStage(stageIndex + (dx < 0 ? 1 : -1)); }
  });
  flow.addEventListener('click', e => {
    if (swiped) { swiped = false; return; }
    if (e.target.closest('.arrow')) return;
    const slot = e.target.closest('.slot[data-rank]');
    if (slot) stageCardAction(+slot.dataset.rank - 1);
  });
  flow.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { e.preventDefault(); setStage(stageIndex + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); setStage(stageIndex - 1); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); stageCardAction(stageIndex); }
  });
  document.getElementById('flowPrev').addEventListener('click', () => setStage(stageIndex - 1));
  document.getElementById('flowNext').addEventListener('click', () => setStage(stageIndex + 1));
  document.getElementById('stageSeeMath').addEventListener('click', () => stageCardAction(stageIndex));
  document.getElementById('stageUnlock').addEventListener('click', () => showGate('pay'));
  document.getElementById('navUnlock').addEventListener('click', () => showGate('pay'));
  document.getElementById('rail').addEventListener('click', e => {
    const tile = e.target.closest('.tile[data-rank]');
    if (!tile) return;
    setStage(+tile.dataset.rank - 1);
    const r = flow.getBoundingClientRect();
    if (r.top < 0 || r.bottom > window.innerHeight) flow.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
}

// ---- KEEP, DOWNGRADE, OR CANCEL? ----
/** The renewal question for annual-fee cards, answered from numbers the drawer
 *  already shows. Display only: reads calcNetValue for this card and for any
 *  no-fee/lower-fee card it can be product-changed to. */
function keepOrDowngradeHTML(card, netValue, totalFee) {
  if (totalFee <= 0) return '';
  const pv = pointsValuations[card.currency] || 1;
  const fmt = n => `$${Math.abs(Math.round(n)).toLocaleString()}`;

  // Best in-data downgrade target at the visitor's spending.
  const targets = (DOWNGRADE_PATHS[card.id] || [])
    .map(id => allCards.find(c => c.id === id)).filter(Boolean)
    .map(t => ({ card: t, net: calcNetValue(t, currentSpending) }))
    .sort((a, b) => b.net - a.net);
  const best = targets[0] || null;

  // Break-even: how much more monthly spend in the card's best category would
  // cover the shortfall. Approximate; caps and choose-your-category rules are
  // ignored, which is why the copy says "about".
  let breakEven = '';
  if (netValue < 0) {
    let bestCat = null, bestRate = 0;
    for (const cat of CATEGORIES) {
      const rate = getEffectiveMultiplier(card, cat.key) * pv / 100;
      if (rate > bestRate) { bestRate = rate; bestCat = cat; }
    }
    if (bestCat && bestRate > 0) {
      const more = Math.ceil((-netValue) / (12 * bestRate) / 10) * 10;
      breakEven = `You'd need about <strong>$${more.toLocaleString()} more a month</strong> on ${bestCat.label.toLowerCase()} just to break even.`;
    }
  }

  let tone, verdict, detail;
  if (best && best.net > netValue) {
    const targetFee = best.card.annualFee + (best.card.membershipRequired ? best.card.membershipRequired.cost : 0);
    tone = 'downgrade';
    verdict = `Downgrade to ${best.card.name}`;
    detail = `At your spending, ${best.card.name} (${targetFee > 0 ? `$${targetFee} fee` : 'no fee'}) nets <strong>${best.net >= 0 ? '+' : '−'}${fmt(best.net)}/yr</strong>, ` +
      `<strong>${fmt(best.net - netValue)} more</strong> than this card's ${netValue >= 0 ? '+' : '−'}${fmt(netValue)}. ` +
      `Product-changing keeps your account open, so your credit history stays intact. ${breakEven}`;
  } else if (netValue >= 0) {
    tone = 'keep';
    verdict = 'Keep it';
    const margin = best ? netValue - best.net : 0;
    detail = `At your spending it clears the $${totalFee.toLocaleString()} fee by <strong>${fmt(netValue)}/yr</strong>` +
      (!best ? '.'
        : margin < 1 ? `, and ties with ${best.card.name} (${best.net >= 0 ? '+' : '−'}${fmt(best.net)}/yr), the card you'd downgrade to, so the perks decide.`
        : `, and beats ${best.card.name} (${best.net >= 0 ? '+' : '−'}${fmt(best.net)}/yr), the card you'd downgrade to, by ${fmt(margin)}.`);
  } else {
    tone = 'cancel';
    verdict = 'Probably not worth the fee';
    detail = `At your spending this card costs you <strong>${fmt(netValue)}/yr</strong> more than it earns, once the $${totalFee.toLocaleString()} fee is paid. ${breakEven}` +
      (best ? '' : ' We don\'t list a no-fee card in this family. Before closing it, ask the issuer whether you can switch to a no-fee card instead, which keeps your credit history intact.');
  }

  return `
    <div class="detail-section">
      <div class="detail-section-title">Keep, downgrade, or cancel?</div>
      <div class="keep-box keep-${tone}">
        <div class="keep-verdict">${verdict}</div>
        <p class="keep-detail">${detail}</p>
        <p class="keep-note">Numbers use your spending and our credit discounts; the sign-up bonus is not counted, since this is the renewal question. Most issuers refund the annual fee if you close within about 30 days of it posting (rules vary). Confirm any product change with the issuer.</p>
      </div>
    </div>
  `;
}

// ---- CHASE 5/24 CHECK ----
/** The visitor's own count of cards opened in the last 24 months, held against
 *  Chase's unwritten 5/24 rule. Display only: it never feeds the ranking, the
 *  wallet builder, or the unlock logic. Saved in localStorage like spending. */
const FIVE24_KEY = 'cv_five24';
let five24 = { count: null, oldest: '' };   // oldest: 'YYYY-MM' the oldest counted card was opened, or ''

function isChaseCard(card) { return /^Chase\b/.test(card.issuer || ''); }

/** 'YYYY-MM' → the month after that card turns 24 months old, e.g. "January 2027". */
function five24DropLabel(oldest) {
  const m = /^(\d{4})-(\d{2})$/.exec(oldest || '');
  if (!m) return '';
  const d = new Date(Number(m[1]), Number(m[2]) - 1 + 25, 1);
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function five24Summary() {
  const n = five24.count;
  if (n == null) return null;
  if (n < 5) return { tone: 'ok', text: `You're at <strong>${n}/24</strong>. Chase's 5/24 rule doesn't block you${n === 4 ? ', but one more card would' : ''}.` };
  const drop = five24DropLabel(five24.oldest);
  let text = `You're at <strong>${n}/24</strong>. Chase very likely declines a new card right now, whatever your score.`;
  if (drop) {
    text += n - 1 < 5
      ? ` The oldest of those stops counting from <strong>${drop}</strong>, give or take a month. That's when Chase opens up again, if you open nothing else first.`
      : ` The oldest of those stops counting from <strong>${drop}</strong>, give or take a month, which only takes you to ${n - 1}/24.`;
  }
  return { tone: 'warn', text };
}

function renderFive24Status() {
  const el = document.getElementById('five24Status');
  if (!el) return;
  const s = five24Summary();
  el.className = 'five24-status' + (s ? ` is-${s.tone}` : '');
  el.innerHTML = s ? s.text : '';
}

function readFive24Inputs() {
  const c = document.getElementById('five24_count');
  const o = document.getElementById('five24_oldest');
  const raw = c ? c.value.trim() : '';
  const n = raw === '' ? NaN : Math.max(0, Math.min(30, Math.round(Number(raw))));
  return { count: Number.isFinite(n) ? n : null, oldest: o ? o.value : '' };
}

/** Only the last 24 months can count, so the month picker offers exactly those. */
function populateFive24Months() {
  const sel = document.getElementById('five24_oldest');
  if (!sel || sel.options.length > 1) return;
  const now = new Date();
  for (let i = 0; i < 24; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const opt = document.createElement('option');
    opt.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    opt.textContent = d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    sel.appendChild(opt);
  }
}

function bindFive24() {
  populateFive24Months();
  ['five24_count', 'five24_oldest'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', () => { five24 = readFive24Inputs(); renderFive24Status(); });
  });
  try {
    const saved = JSON.parse(localStorage.getItem(FIVE24_KEY) || 'null');
    if (saved && typeof saved === 'object') {
      const c = document.getElementById('five24_count');
      const o = document.getElementById('five24_oldest');
      if (c && typeof saved.count === 'number') c.value = saved.count;
      if (o && typeof saved.oldest === 'string') o.value = saved.oldest;   // a month now older than 24 months finds no option and clears itself
      five24 = readFive24Inputs();
    }
  } catch (e) {}
  renderFive24Status();
}

function saveFive24() {
  five24 = readFive24Inputs();
  try { localStorage.setItem(FIVE24_KEY, JSON.stringify(five24)); } catch (e) {}
  renderFive24Status();
}

function resetFive24() {
  five24 = { count: null, oldest: '' };
  const c = document.getElementById('five24_count'); if (c) c.value = '';
  const o = document.getElementById('five24_oldest'); if (o) o.value = '';
  try { localStorage.removeItem(FIVE24_KEY); } catch (e) {}
  renderFive24Status();
}

/** One box in a Chase card's drawer, only once the visitor has entered a count. */
function five24NoteHTML(card) {
  if (!isChaseCard(card) || five24.count == null) return '';
  const n = five24.count;
  const business = (card.tags || []).includes('business');
  const bizLine = business ? ' Chase business cards like this one don\'t add to your count, but you still have to be under it to be approved.' : '';
  let box;
  if (n < 5) {
    box = `<div class="five24-note five24-ok"><strong>5/24 check: at ${n}/24 you're under Chase's limit.</strong>${business ? bizLine : ` This card would take you to ${n + 1}/24.`}</div>`;
  } else {
    const drop = five24DropLabel(five24.oldest);
    const when = drop ? ` The oldest of your ${n} stops counting from ${drop}, give or take a month${n - 1 < 5 ? ', when this card opens up again if you open nothing else first' : `, which only gets you to ${n - 1}/24`}.` : '';
    box = `<div class="five24-note five24-warn"><strong>5/24 check: you're at ${n}/24.</strong> Chase very likely declines applications from anyone who opened 5 or more cards in the last 24 months, whatever their score.${when}${bizLine} Until then, a card from another issuer is the safer application. <span class="five24-src">Your count comes from "Rank for my spending"; change it there.</span></div>`;
  }
  return `
    <div class="detail-section">
      <div class="detail-section-title">Chase's 5/24 rule</div>
      ${box}
    </div>
  `;
}

// ---- DETAIL DRAWER ----
/** "Can you hit the bonus?" check for the detail drawer.
 *  Compares the visitor's total monthly spending (the same five inputs the
 *  ranking uses) against the bonus spend requirement and window. Pure display:
 *  it never feeds the ranking, wallet, or unlock logic. */
function renderBonusCheck(bonus) {
  if (!bonus || !bonus.spendRequired || !bonus.months) return '';
  const monthly = CATEGORIES.reduce((sum, c) => sum + (Number(currentSpending[c.key]) || 0), 0);
  if (monthly <= 0) return '';
  const needPerMonth = bonus.spendRequired / bonus.months;
  const monthsToHit = bonus.spendRequired / monthly;
  const fmt = (n) => Math.round(n).toLocaleString();
  const spendLine = `At your $${fmt(monthly)}/month`;
  let body, cls;
  if (monthly >= needPerMonth) {
    const when = monthsToHit < 1 ? 'the first month' : `about ${monthsToHit.toFixed(1).replace(/\.0$/, '')} months`;
    cls = 'ok';
    body = `<strong>You'd hit this bonus.</strong> ${spendLine} you'd reach $${fmt(bonus.spendRequired)} in ${when}, inside the ${bonus.months}-month window.`;
  } else {
    const shortfall = bonus.spendRequired - monthly * bonus.months;
    cls = 'warn';
    body = `<strong>This bonus would be a stretch.</strong> ${spendLine} you'd spend about $${fmt(monthly * bonus.months)} in ${bonus.months} months, which is $${fmt(shortfall)} short. You'd need roughly $${fmt(needPerMonth - monthly)} more a month to reach it.`;
  }
  return `<div class="bonus-check bonus-check-${cls}">${body} <span class="bonus-check-note">Annual fees, refunds, and balance transfers don't count toward the spend.</span></div>`;
}

function openDetail(card) {
  if (isCardLocked(card.id)) { showGate('pay'); return; }
  const annualValue = calcAnnualValue(card, currentSpending);
  const faceCredits = calcTotalCredits(card);
  const totalCredits = calcRealisticCredits(card);
  const netValue = calcNetValue(card, currentSpending);
  const effectiveRate = calcEffectiveRate(card, currentSpending);
  const rewardsRate = calcRewardsRate(card, currentSpending);
  const totalFee = card.annualFee + (card.membershipRequired ? card.membershipRequired.cost : 0);
  const pv = pointsValuations[card.currency] || 1;

  document.getElementById('detailName').textContent = card.name;
  document.getElementById('detailIssuer').textContent = card.issuer;
  document.getElementById('detailLogo').innerHTML = '';

  // Build body: the card itself first
  let html = `<div class="detail-card-face">${cardFaceHTML(card.id, 0, card.name)}</div>`;

  // Value highlight
  html += `
    <div class="detail-section">
      <div class="value-highlight-box">
        <div class="big-number">${netValue >= 0 ? '+' : '−'}$${Math.abs(netValue).toLocaleString()}</div>
        <div class="big-label">Net annual value, what you keep after the fee</div>
        <div class="big-sub">${totalCredits > 0
            ? `$${annualValue.toLocaleString()} rewards + ~$${totalCredits.toLocaleString()} credits* (of $${faceCredits.toLocaleString()} advertised) − $${totalFee.toLocaleString()} fee`
            : `$${annualValue.toLocaleString()} rewards${totalFee > 0 ? ` − $${totalFee.toLocaleString()} fee` : ''}`
          } · ${effectiveRate}% effective rate<span class="rate-secondary"> (${rewardsRate}% on rewards alone)</span></div>
      </div>
    </div>
  `;

  // Closed to new applicants
  if (isDiscontinued(card)) {
    const since = discontinuedSince(card);
    html += `
      <div class="closed-note">
        <strong>Closed to new applicants</strong>
        ${escHTML(card.issuer)} stopped taking applications for this card${since ? ` by ${since}` : ''}. People who already hold it keep it. We still rank it so you can see what it earns next to cards you can get today.
      </div>
    `;
  }

  // Membership note
  if (card.membershipRequired) {
    html += `
      <div class="membership-note">
        <strong>Membership required</strong>
        ${card.membershipRequired.description}
        ${card.membershipRequired.cost > 0 ? `. $${card.membershipRequired.cost}/yr, already deducted from net value` : ''}
      </div>
    `;
  }

  // Category breakdown
  html += `
    <div class="detail-section">
      <div class="detail-section-title">What you'd earn, by category</div>
      <table class="cat-table">
        <thead>
          <tr>
            <th>Category</th>
            <th>Rate</th>
            <th>Monthly Spend</th>
            <th>Annual Value</th>
          </tr>
        </thead>
        <tbody>
  `;
  let runningTotal = 0;
  const cardHasActiveBoost = hasActiveBoost(card);
  // Use the real per-category value (handles caps, choose, rotating)
  const fullValueMap = calcCardValuePerCategoryFull(card, currentSpending);
  // Identify which categories the chooseYourCategory picked
  const chosenCats = new Set();
  if (card.chooseYourCategory) {
    const cyc = card.chooseYourCategory;
    const annualSpendByCat = {};
    for (const c of CATEGORIES) annualSpendByCat[c.key] = (currentSpending[c.key] || 0) * 12;
    const eligible = (cyc.eligibleCategories || CATEGORIES.map(c => c.key))
      .filter(k => annualSpendByCat[k] > 0);
    const sorted = [...eligible].sort((a, b) => annualSpendByCat[b] - annualSpendByCat[a]);
    sorted.slice(0, cyc.maxCategories || 1).forEach(c => chosenCats.add(c));
  }
  for (const cat of CATEGORIES) {
    const baseMultiplier = card.rewards[cat.key] ?? 1;
    const effectiveMultiplier = getEffectiveMultiplier(card, cat.key);
    const monthlySpend = currentSpending[cat.key] || 0;
    const catAnnual = Math.round(fullValueMap[cat.key] || 0);
    runningTotal += catAnnual;

    const isBoosted = cardHasActiveBoost && effectiveMultiplier !== baseMultiplier;
    const isChosen = chosenCats.has(cat.key);
    const annualSpendCat = monthlySpend * 12;
    const cap = card.rewardCaps && card.rewardCaps[cat.key];
    const isCapped = cap !== undefined && annualSpendCat > cap;

    let rateStr;
    if (isChosen && card.chooseYourCategory) {
      const cyc = card.chooseYourCategory;
      rateStr = `<strong style="color:var(--purple-light)">${cyc.rate}x ★</strong> <span class="cat-multiplier" style="color:var(--text-dim)">(chosen)</span>`;
    } else if (isBoosted) {
      rateStr = `<s style="color:var(--text-dim)">${baseMultiplier}x</s> <strong style="color:var(--purple-light)">${(+effectiveMultiplier.toFixed(2))}x ↑</strong>`;
    } else if (effectiveMultiplier > 1) {
      rateStr = `${effectiveMultiplier}x ${card.currency === 'cashback' ? 'cash' : 'pts'}`;
    } else if (effectiveMultiplier === 0) {
      rateStr = `<span class="cat-multiplier">not earned</span>`;
    } else {
      rateStr = `1x`;
    }
    const cashRate = `(${(effectiveMultiplier * pv).toFixed(1)}¢/$)`;
    const capWarning = isCapped
      ? `<span class="cap-warning" title="Excess earns 1x">over $${cap.toLocaleString()} cap</span>`
      : '';
    html += `
      <tr>
        <td>${cat.label}${capWarning}</td>
        <td>${rateStr} <span class="cat-multiplier">${cashRate}</span></td>
        <td>$${monthlySpend.toLocaleString()}/mo</td>
        <td class="cat-value">$${catAnnual.toLocaleString()}</td>
      </tr>
    `;
  }
  // Rotating bonus row
  if (card.rotatingBonus) {
    const rb = card.rotatingBonus;
    const fulfillment = rb.assumedFulfillment != null ? rb.assumedFulfillment : 1.0;
    const cap = (rb.capPerQuarter || 1500) * (rb.quarters || 4) * fulfillment;
    const extraValue = Math.round(cap * ((rb.rate || 5) - 1) / 100 * pv);
    html += `
      <tr style="border-top:1px dashed var(--border-light);">
        <td colspan="3" style="font-size:12px;color:var(--text-muted);font-style:italic;">
          🔄 Rotating ${rb.rate}% (assumes max'd ${rb.quarters || 4} × $${(rb.capPerQuarter || 1500).toLocaleString()}/quarter)
        </td>
        <td class="cat-value" style="color:var(--purple-light);">+$${extraValue.toLocaleString()}</td>
      </tr>
    `;
  }
  // Choose-your-category info row
  if (card.chooseYourCategory) {
    const cyc = card.chooseYourCategory;
    const annualCap = cyc.capPerCycle * cyc.cyclesPerYear;
    html += `
      <tr style="border-top:1px dashed var(--border-light);">
        <td colspan="4" style="font-size:12px;color:var(--text-muted);font-style:italic;">
          ⭐ Auto-picked top ${cyc.maxCategories || 1} category from your spending. ${cyc.rate}% capped at $${annualCap.toLocaleString()}/yr (excess earns 1x).
        </td>
      </tr>
    `;
  }
  if (card.note) {
    html += `
      <tr>
        <td colspan="4" style="font-size:12px;color:var(--text-muted);padding-top:8px;font-style:italic;">
          💡 ${card.note}
        </td>
      </tr>
    `;
  }
  html += `
        <tr class="total-row">
          <td colspan="3">Total Annual Value</td>
          <td>$${runningTotal.toLocaleString()}</td>
        </tr>
      </tbody>
    </table>
    </div>
  `;

  // Credits breakdown
  if (card.credits && card.credits.length > 0) {
    html += `
      <div class="detail-section">
        <div class="detail-section-title">Statement credits, and what they're really worth</div>
        <div class="credits-list">
    `;
    for (const credit of card.credits) {
      const realistic = creditRealisticValue(credit);
      const typeLabel = CREDIT_TYPE_LABELS[credit.type] || '';
      const discounted = realistic < credit.value;
      html += `
        <div class="credit-item">
          <div class="credit-header">
            <span class="credit-label">${credit.label}${typeLabel ? ` <span class="credit-type-badge credit-type-${credit.type}">${typeLabel}</span>` : ''}</span>
            <span class="credit-value">${discounted ? `<s class="credit-face">$${credit.value.toLocaleString()}</s> ~$${realistic.toLocaleString()}/yr` : `$${credit.value.toLocaleString()}/yr`}</span>
          </div>
          <div class="credit-desc">${credit.desc}</div>
        </div>
      `;
    }
    html += `
          <div class="credit-item credit-total">
            <div class="credit-header">
              <span class="credit-label">Realistic Annual Credits</span>
              <span class="credit-value"><s class="credit-face">$${faceCredits.toLocaleString()}</s> ~$${totalCredits.toLocaleString()}/yr</span>
            </div>
          </div>
        </div>
        ${card.creditsCaveat ? `<div class="credits-caveat">${card.creditsCaveat}</div>` : ''}
        <p class="credits-disclaimer">* Each credit is valued by how usable it is in practice: automatic 100%, flexible 90%, monthly expiring 60%, portal-only 50%, single-merchant 30%. The advertised amount is shown struck through.</p>
      </div>
    `;
  }

  // Fee summary
  html += `
    <div class="detail-section">
      <div class="detail-section-title">Is the fee worth it?</div>
      <div class="fee-summary">
        <div class="fee-box">
          <div class="fee-num green">$${annualValue.toLocaleString()}</div>
          <div class="fee-lbl">Rewards earned</div>
        </div>
        ${totalCredits > 0 ? `
        <div class="fee-box">
          <div class="fee-num green">~$${totalCredits.toLocaleString()}</div>
          <div class="fee-lbl">Credits you'd use*</div>
        </div>
        ` : ''}
        <div class="fee-box">
          <div class="fee-num red">$${totalFee.toLocaleString()}</div>
          <div class="fee-lbl">Annual fee</div>
        </div>
        <div class="fee-box">
          <div class="fee-num ${netValue >= 0 ? 'green' : 'red'}">
            ${netValue >= 0 ? '+' : ''}$${netValue.toLocaleString()}
          </div>
          <div class="fee-lbl">What you keep per year</div>
        </div>
      </div>
    </div>
  `;

  // Keep, downgrade, or cancel? (annual-fee cards only)
  html += keepOrDowngradeHTML(card, netValue, totalFee);

  // Tier Boost & True Net Value (Phase 3)
  if (card.tierRewards) {
    const active = getActiveTier(card);
    const isBoosted = cardHasActiveBoost;
    const rel = bankRelationships[card.tierRewards.program] || { deposits: 0, tierIndex: 0 };
    const oppCost = isBoosted ? calcOpportunityCost() : 0;
    const trueNet = netValue - oppCost;
    const depositApy = card.tierRewards.depositApy || 0.01;
    const bankInterest = rel.deposits ? rel.deposits * (depositApy / 100) : 0;
    const altInterest = rel.deposits ? rel.deposits * (comparisonApy / 100) : 0;

    let tierTableRows = '';
    for (const t of card.tierRewards.tiers) {
      const isCurrent = active && active.tier.name === t.name;
      const rateStr = card.tierRewards.boostType === 'absolute'
        ? `${t.absoluteRate}%`
        : `${Math.round((t.boostMultiplier - 1) * 100)}% boost`;
      tierTableRows += `<tr ${isCurrent ? 'class="tier-current"' : ''}>
        <td>${isCurrent ? '✓ ' : ''}${t.name}</td>
        <td>$${(t.minDeposit || 0).toLocaleString()}+</td>
        <td>${rateStr}</td>
      </tr>`;
    }

    html += `
      <div class="detail-section tier-section ${isBoosted ? 'is-boosted' : ''}">
        <div class="detail-section-title">${card.tierRewards.displayName || card.tierRewards.program} ${isBoosted ? '<span class="tier-active-pill">Active</span>' : '<span class="tier-eligible-pill">Eligible</span>'}</div>
        ${!isBoosted ? `
          <p class="tier-cta">Open the Personalize panel and enter your deposits at ${card.tierRewards.depositBank} to see your boosted rewards.</p>
        ` : ''}
        <table class="tier-table">
          <thead><tr><th>Tier</th><th>Min deposit</th><th>Reward</th></tr></thead>
          <tbody>${tierTableRows}</tbody>
        </table>
        ${isBoosted ? `
          <div class="tier-true-net">
            <div class="tier-row"><span>Rewards (boosted)</span><strong class="green">+$${annualValue.toLocaleString()}</strong></div>
            ${totalCredits > 0 ? `<div class="tier-row"><span>Credits (realistic)</span><strong class="green">+$${totalCredits.toLocaleString()}</strong></div>` : ''}
            <div class="tier-row"><span>Annual fee</span><strong class="red">−$${totalFee.toLocaleString()}</strong></div>
            <div class="tier-row tier-row-divider"><span>Net before opportunity cost</span><strong class="${netValue >= 0 ? 'green' : 'red'}">${netValue >= 0 ? '+' : ''}$${netValue.toLocaleString()}</strong></div>
            <div class="tier-row"><span>Deposits at ${card.tierRewards.depositBank}</span><strong>$${rel.deposits.toLocaleString()}</strong></div>
            <div class="tier-row"><span>Bank pays you (${depositApy}% APY)</span><strong class="green">+$${Math.round(bankInterest).toLocaleString()}/yr</strong></div>
            <div class="tier-row"><span>Comparison APY (${comparisonApy}%)</span><strong class="green">+$${Math.round(altInterest).toLocaleString()}/yr</strong></div>
            <div class="tier-row"><span>Opportunity cost</span><strong class="red">−$${oppCost.toLocaleString()}/yr</strong></div>
            <div class="tier-row tier-row-final ${trueNet < 0 ? 'is-negative' : ''}">
              <span>True net value</span>
              <strong class="${trueNet >= 0 ? 'green' : 'red'}">${trueNet >= 0 ? '+' : ''}$${trueNet.toLocaleString()}/yr</strong>
            </div>
            ${trueNet < 0 ? `<div class="tier-warning">Tier deposits cost more than this card earns. Lower your tier or compare against a lower-yield benchmark.</div>` : ''}
          </div>
        ` : ''}
      </div>
    `;
  }

  // Signup bonus
  if (card.signupBonus) {
    const bonus = card.signupBonus;
    let bonusText = '';
    // Cash bonuses are stored in dollars (e.g. 200 = $200), even on cards whose
    // ongoing rewards are points (Citi Double Cash, Freedom Unlimited). No real
    // points bonus is under 5,000, so a small number means dollars.
    const isCashBonus = typeof bonus.points === 'number' && bonus.points < 5000;
    if (isCashBonus) {
      bonusText = `<strong>$${bonus.points.toLocaleString()} cash back</strong>`;
      if (bonus.spendRequired) {
        bonusText += ` after spending $${bonus.spendRequired.toLocaleString()} in ${bonus.months} months`;
      }
    } else if (bonus.points && typeof bonus.points === 'number') {
      const bonusCash = Math.round(bonus.points * (pv / 100));
      bonusText = `<strong>${bonus.points.toLocaleString()} bonus points</strong> ≈ <strong>$${bonusCash.toLocaleString()} in value</strong>`;
      if (bonus.spendRequired) {
        bonusText += ` after spending $${bonus.spendRequired.toLocaleString()} in ${bonus.months} months`;
      }
    } else if (bonus.description) {
      bonusText = `<strong>${bonus.description}</strong>`;
    }
    html += `
      <div class="detail-section">
        <div class="detail-section-title">Sign-up bonus</div>
        <div class="bonus-box">${bonusText}</div>
        ${renderBonusCheck(bonus)}
      </div>
    `;
  }

  // Perks
  if (card.perks && card.perks.length) {
    html += `
      <div class="detail-section">
        <div class="detail-section-title">Perks worth knowing about</div>
        <ul class="perks-list">
          ${card.perks.map(p => `<li>${p}</li>`).join('')}
        </ul>
      </div>
    `;
  }

  // Chase 5/24 check, only when the visitor has entered a count (display only)
  if (!isDiscontinued(card)) html += five24NoteHTML(card);

  // Apply button (or the closed badge for a card nobody can apply for)
  html += isDiscontinued(card) ? `
    <div class="detail-section detail-closed">
      ${closedBadgeHTML('closed-badge-lg')}
      <p class="closed-sub">Already have it? Keep using it. Otherwise compare the cards above that are still open.</p>
    </div>
  ` : `
    <div class="detail-section">
      <a href="${card.applyUrl}" target="_blank" rel="noopener" class="btn-apply-card" data-card-id="${card.id}" data-card-name="${card.name}" data-card-issuer="${card.issuer}" data-apply-location="detail-drawer">
        Apply for the ${card.name} →
      </a>
    </div>
  `;

  document.getElementById('detailBody').innerHTML = html;
  document.getElementById('detailDrawer').classList.add('open');
  document.getElementById('detailOverlay').classList.add('open');
}

function closeDetail() {
  document.getElementById('detailDrawer').classList.remove('open');
  document.getElementById('detailOverlay').classList.remove('open');
}

// ---- COMPARE ----
function toggleCompare(cardId, checked) {
  if (checked && isCardLocked(cardId)) { showGate('pay'); renderCards(); return; }
  if (checked) {
    if (compareList.length >= 3) {
      alert('You can compare up to 3 cards at a time. Remove one first.');
      renderCards();
      return;
    }
    if (!compareList.includes(cardId)) compareList.push(cardId);
  } else {
    compareList = compareList.filter(id => id !== cardId);
  }
  renderCompareBar();
  renderCards();
}

function renderCompareBar() {
  const bar = document.getElementById('compareBar');
  const slots = document.getElementById('compareSlots');
  if (compareList.length === 0) {
    bar.classList.remove('visible');
    return;
  }
  bar.classList.add('visible');
  slots.innerHTML = compareList.map(id => {
    const card = allCards.find(c => c.id === id);
    return `<div class="compare-slot"><strong>${card.name}</strong>${card.issuer}</div>`;
  }).join('');
}

function openCompareModal() {
  if (compareList.length < 2) {
    alert('Select at least 2 cards to compare.');
    return;
  }
  const cards = compareList.map(id => allCards.find(c => c.id === id));

  const rows = [
    { label: 'Annual Fee', fn: (c) => `$${(c.annualFee + (c.membershipRequired ? c.membershipRequired.cost : 0)).toLocaleString()}` },
    ...(cards.some(isDiscontinued) ? [{ label: 'Availability', fn: (c) => isDiscontinued(c) ? 'Closed to new applicants' : 'Open to apply' }] : []),
    { label: 'Rewards Earned', fn: (c) => `$${calcAnnualValue(c, currentSpending).toLocaleString()}`, compare: true, better: 'max' },
    { label: 'Realistic Credits*', fn: (c) => { const tc = calcRealisticCredits(c); const face = calcTotalCredits(c); return tc > 0 ? `~$${tc.toLocaleString()} (of $${face.toLocaleString()})` : '—'; }, compare: true, better: 'max', valueKey: (c) => calcRealisticCredits(c) },
    { label: 'Net Annual Value', fn: (c) => `$${calcNetValue(c, currentSpending).toLocaleString()}`, compare: true, better: 'max' },
    { label: 'Effective Rate', fn: (c) => `${calcEffectiveRate(c, currentSpending)}%`, compare: true, better: 'max' },
    ...CATEGORIES.map(cat => ({
      label: `${cat.label}`,
      fn: (c) => {
        const m = c.rewards[cat.key] ?? 1;
        const pv = pointsValuations[c.currency] || 1;
        return `${m}x = ${(m * pv).toFixed(1)}¢/$`;
      },
      compare: true,
      better: 'max',
      valueKey: (c) => (c.rewards[cat.key] ?? 1) * (pointsValuations[c.currency] || 1),
    })),
    { label: 'Best For', fn: (c) => c.bestFor || '—' },
  ];

  let html = `<table class="compare-table"><thead><tr><th>Feature</th>`;
  for (const c of cards) html += `<th>${c.name}</th>`;
  html += `</tr></thead><tbody>`;

  for (const row of rows) {
    html += `<tr><td>${row.label}</td>`;
    const values = cards.map(c => row.valueKey ? row.valueKey(c) : parseFloat(String(row.fn(c)).replace(/[^0-9.-]/g, '')));
    const best = row.better === 'max' ? Math.max(...values) : Math.min(...values);
    for (let i = 0; i < cards.length; i++) {
      const display = row.fn(cards[i]);
      const isWinner = row.compare && values[i] === best;
      html += `<td class="${isWinner ? 'compare-winner' : ''}">${display}${isWinner && row.compare ? ' ✓' : ''}</td>`;
    }
    html += `</tr>`;
  }

  html += `</tbody></table>`;
  document.getElementById('compareTableWrap').innerHTML = html;
  document.getElementById('compareOverlay').classList.add('open');
}

// ---- PERSONALIZE ----
function getSpendingFromInputs() {
  const out = {};
  for (const k of CATEGORY_KEYS) {
    const inp = document.getElementById('sp_' + k);
    out[k] = inp ? (parseFloat(inp.value) || 0) : 0;
  }
  return out;
}

/** Write a spending profile into the drawer inputs. */
function setSpendingInputs(spending) {
  for (const k of CATEGORY_KEYS) {
    const inp = document.getElementById('sp_' + k);
    if (inp) inp.value = spending[k] != null ? spending[k] : 0;
  }
}

/** Reads tier selections + deposit amounts + comparison APY from the drawer. */
function getBankRelationshipsFromInputs() {
  const bofaTierEl = document.querySelector('input[name="bofa_tier"]:checked');
  const usbTierEl = document.querySelector('input[name="usb_tier"]:checked');
  const bofaDeposits = parseFloat(document.getElementById('bofa_deposits')?.value) || 0;
  const usbDeposits = parseFloat(document.getElementById('usb_deposits')?.value) || 0;
  const apy = parseFloat(document.getElementById('comparisonApy')?.value);

  return {
    relationships: {
      "BofA Preferred Rewards": {
        tierIndex: bofaTierEl ? parseInt(bofaTierEl.value, 10) : 0,
        deposits: bofaDeposits,
      },
      "US Bank Smartly": {
        tierIndex: usbTierEl ? parseInt(usbTierEl.value, 10) : 0,
        deposits: usbDeposits,
      },
    },
    comparisonApy: isNaN(apy) ? 4.5 : apy,
  };
}

function applyPersonalization() {
  const btn = document.getElementById('btnApply');
  if (btn && btn.dataset.busy === '1') return; // prevent double-click
  if (btn) {
    btn.dataset.busy = '1';
    btn.classList.add('is-loading');
    btn.dataset.originalText = btn.textContent;
    btn.innerHTML = '<span class="btn-spinner" aria-hidden="true"></span> Calculating…';
    btn.disabled = true;
  }

  // Apply spending and re-render right away so the recompute is honest…
  currentSpending = getSpendingFromInputs();
  const bankInputs = getBankRelationshipsFromInputs();
  bankRelationships = bankInputs.relationships;
  comparisonApy = bankInputs.comparisonApy;
  isPersonalized = true;
  try { localStorage.setItem(GATE_KEYS.spending, JSON.stringify(currentSpending)); } catch (e) {}
  saveFive24();
  track('spending_own_done');
  completeGateChoice('mine');
  document.querySelector('.default-profile-label').innerHTML = `
    <span class="profile-dot personalized"></span>
    Ranked by your spending
  `;
  renderCards();
  flashTopCards();

  // …but keep the drawer open briefly so the user sees the confirmation.
  setTimeout(() => {
    closePersonalizeDrawer();
    if (btn) {
      btn.classList.remove('is-loading');
      btn.disabled = false;
      btn.dataset.busy = '0';
      btn.textContent = btn.dataset.originalText || 'Show my ranking →';
    }
    showToast('Ranking updated for your spending', 'success');
    // Scroll so the #1 card sits right under the sticky filter bar. Wait for
    // the drawer's collapse animation to finish first, otherwise the page is
    // still shrinking while we measure and the list lands too far down.
    setTimeout(scrollToTopCards, 400);
  }, 500);
}

/** After a re-rank, bring the stage (the new top cards) into view. */
function scrollToTopCards() {
  const target = document.querySelector('.hero .eyebrow') || document.getElementById('flow');
  if (!target) return;
  const top = target.getBoundingClientRect().top + window.scrollY - 16;
  window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
}

/** Flash the top 3 card rows briefly when ranking updates. */
function flashTopCards() {
  const rows = document.querySelectorAll('#cardList .card-row');
  for (let i = 0; i < Math.min(3, rows.length); i++) {
    const row = rows[i];
    row.classList.remove('flash-update');
    // Force reflow so re-adding the class restarts the animation
    void row.offsetWidth;
    row.classList.add('flash-update');
    // Stagger slightly so they ripple
    row.style.animationDelay = `${i * 80}ms`;
    setTimeout(() => {
      row.classList.remove('flash-update');
      row.style.animationDelay = '';
    }, 700 + i * 80);
  }
}

/** Show a transient toast notification at bottom-right. */
function showToast(message, variant = 'success', duration = 2500) {
  const host = document.getElementById('toastHost');
  if (!host) return;
  const toast = document.createElement('div');
  toast.className = `toast toast-${variant}`;
  toast.setAttribute('role', 'status');
  toast.textContent = message;
  host.appendChild(toast);
  // Trigger enter animation on next frame
  requestAnimationFrame(() => toast.classList.add('toast-enter'));
  setTimeout(() => {
    toast.classList.remove('toast-enter');
    toast.classList.add('toast-leave');
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

function resetPersonalization() {
  currentSpending = { ...DEFAULT_SPENDING };
  isPersonalized = false;
  setSpendingInputs(DEFAULT_SPENDING);

  // Reset banking relationships
  bankRelationships = {
    "BofA Preferred Rewards": { tierIndex: 0, deposits: 0 },
    "US Bank Smartly":         { tierIndex: 0, deposits: 0 }
  };
  comparisonApy = 4.5;
  const radio0 = document.querySelector('input[name="bofa_tier"][value="0"]');
  if (radio0) radio0.checked = true;
  const radio0u = document.querySelector('input[name="usb_tier"][value="0"]');
  if (radio0u) radio0u.checked = true;
  const bofaDeposits = document.getElementById('bofa_deposits');
  if (bofaDeposits) bofaDeposits.value = 0;
  const usbDeposits = document.getElementById('usb_deposits');
  if (usbDeposits) usbDeposits.value = 0;
  const apyInput = document.getElementById('comparisonApy');
  if (apyInput) apyInput.value = 4.5;
  resetFive24();

  document.querySelector('.default-profile-label').innerHTML = `
    <span class="profile-dot default"></span>
    Ranked by average American spending
  `;
  renderCards();
}

function openPersonalizeDrawer() {
  const drawer = document.getElementById('personalizeDrawer');
  drawer.classList.add('open');
  // The gate's scroll lock must not outlive the gate itself: on phones the
  // drawer is taller than the viewport, and a locked body makes the lower
  // inputs and the Apply button unreachable. Blur on the background stays.
  document.body.classList.remove('gate-open');
  setTimeout(() => drawer.scrollIntoView({ behavior: 'smooth', block: 'start' }), 380);
}

function closePersonalizeDrawer() {
  document.getElementById('personalizeDrawer').classList.remove('open');
  // Backed out of "enter my spending" without applying — bring the gate back.
  if (gatePending) {
    gatePending = false;
    showGate('choice');
  }
}

// ---- EVENT LISTENERS ----
function bindEvents() {
  // Personalize
  document.getElementById('btnPersonalize').addEventListener('click', () => {
    const drawer = document.getElementById('personalizeDrawer');
    if (drawer.classList.contains('open')) {
      closePersonalizeDrawer();
    } else {
      openPersonalizeDrawer();
    }
  });
  document.getElementById('drawerClose').addEventListener('click', closePersonalizeDrawer);
  bindStage();
  document.getElementById('btnApply').addEventListener('click', applyPersonalization);
  document.getElementById('btnReset').addEventListener('click', resetPersonalization);

  // Wallet Builder: mode toggle
  document.querySelectorAll('.wallet-mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const n = btn.dataset.n;
      setWalletMode(n === 'max' ? 'max' : parseInt(n, 10));
    });
  });

  // Inputs: live re-rank on Enter
  document.querySelectorAll('.spending-inputs input').forEach(input => {
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') applyPersonalization();
    });
  });

  // Search
  let searchTimeout;
  document.getElementById('searchInput').addEventListener('input', (e) => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      currentSearch = e.target.value.trim();
      renderCards();
    }, 200);
  });

  // Sort
  document.getElementById('sortSelect').addEventListener('change', (e) => {
    currentSort = e.target.value;
    renderCards();
  });

  // Valuation toggle
  document.querySelectorAll('.val-toggle-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.mode;
      if (mode === valuationMode) return;
      valuationMode = mode;
      document.querySelectorAll('.val-toggle-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      if (mode === 'cash') {
        // Set transferable/cashable programs to 1.0 (cash redemption). Airline and
        // hotel co-brand points have no cash-out, so their value doesn't change here.
        for (const key of Object.keys(pointsValuations)) {
          if (!NON_CASHABLE_CURRENCIES.has(key)) pointsValuations[key] = 1.0;
        }
      } else {
        // Restore transfer partner valuations
        Object.assign(pointsValuations, transferValuations);
      }
      renderCards();
    });
  });

  // Column help popover
  document.getElementById('colHelpClose').addEventListener('click', () => {
    document.getElementById('colHelpPopover').classList.remove('open');
  });
  document.getElementById('colHelpPopover').addEventListener('click', (e) => {
    if (e.target === document.getElementById('colHelpPopover')) {
      document.getElementById('colHelpPopover').classList.remove('open');
    }
  });

  // Valuation help popover
  document.getElementById('valHelpBtn').addEventListener('click', () => {
    document.getElementById('valHelpPopover').classList.add('open');
  });
  document.getElementById('valHelpClose').addEventListener('click', () => {
    document.getElementById('valHelpPopover').classList.remove('open');
  });
  document.getElementById('valHelpPopover').addEventListener('click', (e) => {
    if (e.target === document.getElementById('valHelpPopover')) {
      document.getElementById('valHelpPopover').classList.remove('open');
    }
  });

  // Filters
  document.getElementById('filterChips').addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    currentFilter = chip.dataset.filter;
    renderCards();
  });

  // Detail close
  document.getElementById('detailClose').addEventListener('click', closeDetail);
  document.getElementById('detailOverlay').addEventListener('click', closeDetail);

  // Compare bar
  document.getElementById('btnCompareView').addEventListener('click', openCompareModal);
  document.getElementById('btnCompareClear').addEventListener('click', () => {
    compareList = [];
    renderCompareBar();
    renderCards();
  });

  // Compare modal close
  document.getElementById('compareModalClose').addEventListener('click', () => {
    document.getElementById('compareOverlay').classList.remove('open');
  });
  document.getElementById('compareOverlay').addEventListener('click', (e) => {
    if (e.target === document.getElementById('compareOverlay')) {
      document.getElementById('compareOverlay').classList.remove('open');
    }
  });

  // Keyboard: Escape closes drawers/modals, / focuses search
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeDetail();
      closePersonalizeDrawer();
      document.getElementById('compareOverlay').classList.remove('open');
      document.getElementById('valHelpPopover').classList.remove('open');
      document.getElementById('colHelpPopover').classList.remove('open');
    }
    if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
      e.preventDefault();
      document.getElementById('searchInput').focus();
    }
  });
}

/* ---------- Onboarding gate + paywall ---------- */
// Payments run through Polar (merchant of record). Three things are needed
// from the Polar dashboard; the checkout link lives on #gateBuy's href in
// index.html, the two ids live here.
//   organizationId: Settings > General > Organization ID
//   benefitId:      the License Keys benefit attached to the product
// A sandbox.polar.sh checkout link automatically routes validation to
// sandbox-api.polar.sh, so test purchases (card 4242 4242 4242 4242) unlock
// the site exactly like real ones.
const PAYWALL = {
  enabled: true,
  organizationId: 'd1bb307d-f54f-45a5-a635-a5de6d64ba66',
  benefitId: '669eea83-dcc3-4480-86cf-b701c61dbcaa',
  // Customer portal where buyers can re-read their key.
  portalUrl: 'https://polar.sh/card-value/portal',
  price: '$9',            // launch-offer price (the offer ended Nov 30, so this is no longer shown)
  regularPrice: '$29',     // the price shown and charged now; must match the Polar product price
  // Launch offer ends at the end of Nov 30 US Eastern time. After this, the bar
  // hides and the site shows the regular price again (Polar product is $29).
  offerEnds: '2026-12-01T05:00:00Z',
  freeRanks: [4, 5],      // only these net-value ranks stay visible unlicensed
};
/** Days left in the launch offer (1 on the last day), or 0 once it has ended. */
function offerDaysLeft() {
  const end = Date.parse(PAYWALL.offerEnds);
  if (!end) return 0;
  const ms = end - Date.now();
  return ms > 0 ? Math.ceil(ms / 86400000) : 0;
}
function offerActive() { return offerDaysLeft() > 0; }
/** The price to show and charge: the launch price while the offer runs, then the regular one. */
function currentPrice() { return offerActive() ? PAYWALL.price : PAYWALL.regularPrice; }

function renderOffer() {
  const active = offerActive();
  const days = offerDaysLeft();
  const licensed = !PAYWALL.enabled || isLicensed();
  let dismissed = false;
  try { dismissed = localStorage.getItem('cv_offer_dismissed') === PAYWALL.offerEnds; } catch (e) {}
  const bar = document.getElementById('offerBar');
  if (bar) {
    bar.hidden = !active || licensed || dismissed;
    document.body.classList.toggle('has-offer', !bar.hidden);
    const d = document.getElementById('offerDays');
    if (d) d.textContent = days === 1 ? ' · last day' : ` · ${days} days left`;
  }
  const amt = document.getElementById('gatePriceAmt');
  if (amt) amt.textContent = currentPrice();
  const was = document.getElementById('gateWas');
  if (was) was.hidden = !active;
  const line = document.getElementById('gateOffer');
  if (line) {
    line.hidden = !active;
    line.textContent = days === 1 ? 'Launch offer · last day at this price' : `Launch offer · ${days} days left at this price`;
  }
}
function initOffer() {
  // The whole bar opens the unlock (on phones the button is hidden to keep it one or two lines).
  const bar = document.getElementById('offerBar');
  if (bar) bar.addEventListener('click', e => { if (!e.target.closest('#offerClose')) showGate('pay'); });
  const x = document.getElementById('offerClose');
  if (x) x.addEventListener('click', () => {
    try { localStorage.setItem('cv_offer_dismissed', PAYWALL.offerEnds); } catch (e) {}
    renderOffer();
  });
  renderOffer();
}

function polarCheckoutUrl() {
  const a = document.getElementById('gateBuy');
  const href = a ? (a.getAttribute('href') || '') : '';
  return href.startsWith('http') ? href : '';
}
function polarApiBase() {
  return polarCheckoutUrl().includes('sandbox.polar.sh') ? 'https://sandbox-api.polar.sh' : 'https://api.polar.sh';
}
const GATE_KEYS = { mode: 'cv_gate_mode', spending: 'cv_spending', license: 'cv_license' };
let gatePending = false;   // true while "enter my spending" chose but not applied

function gateEl() { return document.getElementById('gateOverlay'); }

function setGateBlur(on) {
  [...document.body.children].forEach(el => {
    if (el.id === 'gateOverlay' || el.classList.contains('personalize-drawer')) return;
    el.classList.toggle('gate-blur', on);
  });
  document.body.classList.toggle('gate-open', on);
}

/** Anonymous usage counts for Google Analytics (no personal data, no spending amounts). */
function track(name, params) {
  try { if (typeof gtag === 'function') gtag('event', name, params || {}); } catch (e) {}
}

function showGate(step) {
  // The paywall: counted each time the pay step opens for someone who hasn't paid
  // (not the key-entry screen people land on after checkout).
  if (step === 'pay' && !isLicensed() && !postCheckout) track('paywall_shown');
  document.getElementById('gateStepChoice').hidden = step !== 'choice';
  document.getElementById('gateStepPay').hidden = step !== 'pay';
  gateEl().hidden = false;
  setGateBlur(true);
}

function hideGate() {
  gateEl().hidden = true;
  gatePending = false;
  setGateBlur(false);
}

function isLicensed() {
  return !!localStorage.getItem(GATE_KEYS.license);
}

/** Ids of every locked card for the current spending — the paid tier.
 *  Everything except the freeRanks positions (by net value) is locked.
 *  Computed over ALL cards so no filter, search, or sort order can surface them. */
function getLockedCardIds() {
  if (!PAYWALL.enabled || isLicensed() || !allCards.length) return new Set();
  const ranked = rankableCards().sort((a, b) => calcNetValue(b, currentSpending) - calcNetValue(a, currentSpending));
  const free = new Set(PAYWALL.freeRanks.map(r => ranked[r - 1] && ranked[r - 1].id).filter(Boolean));
  return new Set(ranked.filter(c => !free.has(c.id)).map(c => c.id));
}

function isCardLocked(cardId) {
  return getLockedCardIds().has(cardId);
}

function completeGateChoice(mode) {
  try { localStorage.setItem(GATE_KEYS.mode, mode); } catch (e) {}
  gatePending = false;
  // Partial-access model: never hard-wall the site after the spending choice.
  // Ranks 4+ stay free; the locked top-3 rows and wallet builder sell the unlock.
  hideGate();
}

/** Validate a key against our Polar organization + license benefit.
 *  Returns 'ok' | 'revoked' | 'invalid' | 'network'. Polar's validate endpoint
 *  is public and scoped by organization_id (and benefit_id when set), so a key
 *  from any other seller or product comes back 404. */
async function validateLicenseKey(key) {
  if (!PAYWALL.organizationId) return 'network';
  const body = { key, organization_id: PAYWALL.organizationId };
  if (PAYWALL.benefitId) body.benefit_id = PAYWALL.benefitId;
  try {
    const res = await fetch(polarApiBase() + '/v1/customer-portal/license-keys/validate', {
      method: 'POST',
      headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (res.status === 404 || res.status === 422) return 'invalid';
    if (!res.ok) return 'network';
    const data = await res.json();
    if (data && data.status === 'granted') return 'ok';
    if (data && (data.status === 'revoked' || data.status === 'disabled')) return 'revoked';
    return 'invalid';
  } catch (err) {
    return 'network';
  }
}

function unlockWith(key) {
  try { localStorage.setItem(GATE_KEYS.license, key); } catch (e) {}
  showToast('Unlocked. Welcome to CardValue.', 'success');
  hideGate();
  renderCards();
  renderOffer();
}

async function activateLicense() {
  const input = document.getElementById('gateLicense');
  const msg = document.getElementById('gateLicenseMsg');
  const key = (input.value || '').trim();
  if (!key) { msg.textContent = 'Paste the license key from your receipt email.'; return; }
  msg.textContent = 'Checking…';
  const result = await validateLicenseKey(key);
  if (result === 'ok') { msg.textContent = ''; unlockWith(key); }
  else if (result === 'revoked') msg.textContent = 'That key has been refunded or disabled.';
  else if (result === 'network') msg.textContent = 'Couldn\'t reach the license server. Try again in a minute.';
  else msg.textContent = 'That key didn\'t work. Check for typos, or email support@cardvalue.org and we\'ll sort it out.';
}

/** Handle the return trip from checkout.
 *  Polar's success redirect carries ?checkout_id=... plus a short-lived
 *  ?customer_session_token=... for the buyer. That token can read the buyer's
 *  own license keys from Polar's customer-portal API, so we fetch the key and
 *  unlock without any pasting. If that fails for any reason we fall back to
 *  the "paste your key" step (the key is also in the Polar email and portal).
 *  ?license_key=/?key= is still honored so a support reply can send a
 *  one-click unlock link. */
let postCheckout = false;
async function fetchKeyWithSessionToken(token) {
  try {
    const url = polarApiBase() + '/v1/customer-portal/license-keys/?limit=10'
      + (PAYWALL.benefitId ? '&benefit_id=' + encodeURIComponent(PAYWALL.benefitId) : '');
    const res = await fetch(url, { headers: { 'Accept': 'application/json', 'Authorization': 'Bearer ' + token } });
    if (!res.ok) return '';
    const data = await res.json();
    const granted = (data.items || []).find(k => k.status === 'granted' && k.key);
    return granted ? granted.key : '';
  } catch (err) {
    return '';
  }
}
async function autoUnlockFromUrl() {
  const params = new URLSearchParams(location.search);
  let key = (params.get('license_key') || params.get('key') || '').trim();
  const checkoutId = (params.get('checkout_id') || '').trim();
  const sessionToken = (params.get('customer_session_token') || '').trim();
  if (!key && !checkoutId && !sessionToken) return;
  // Clean the params out of the address bar either way (don't leave them in history).
  ['license_key', 'key', 'checkout_id', 'customer_session_token'].forEach(k => params.delete(k));
  const qs = params.toString();
  history.replaceState(null, '', location.pathname + (qs ? '?' + qs : ''));
  if (isLicensed()) return;
  if (!key && sessionToken) key = await fetchKeyWithSessionToken(sessionToken);
  if (key) {
    const result = await validateLicenseKey(key);
    if (result === 'ok') { unlockWith(key); return; }
    if (result === 'network') {
      showToast('Payment received, but we couldn\'t reach the license server. Your key is in your receipt email.', 'error');
    }
  }
  postCheckout = true;
}

/** Swap the pay step into its "you just paid" state. */
function showPostCheckoutState() {
  document.getElementById('gatePayTitle').textContent = 'Payment received';
  document.getElementById('gatePaySub').textContent = 'Your license key is in the email from Polar (check spam if it\'s not there). Paste it below and you\'re in.';
  document.getElementById('gateBuyWrap').hidden = true;
  const note = document.getElementById('gatePortalNote');
  const link = document.getElementById('gatePortalLink');
  if (PAYWALL.portalUrl) { link.href = PAYWALL.portalUrl; note.hidden = false; }
  document.getElementById('gateLater').textContent = 'I\'ll do this later';
}

function restoreSavedSpending() {
  try {
    const raw = localStorage.getItem(GATE_KEYS.spending);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (!saved || typeof saved !== 'object') return;
    // Profiles saved before the category split lack the newer keys; those keep
    // the default so the total stays realistic instead of dropping to zero.
    for (const k of CATEGORY_KEYS) {
      if (typeof saved[k] === 'number' && saved[k] >= 0) currentSpending[k] = saved[k];
    }
    setSpendingInputs(currentSpending);
    isPersonalized = true;
    const label = document.querySelector('.default-profile-label');
    if (label) label.innerHTML = '<span class="profile-dot personalized"></span> Ranked by your spending';
  } catch (e) {}
}

function initGate() {
  // Bind the pay step unconditionally: locked rows can open it at any time.
  initOffer();
  const buy = document.getElementById('gateBuy');
  if (!polarCheckoutUrl()) {
    // No checkout link yet: don't send anyone to a dead button.
    buy.textContent = 'Checkout opens soon';
    buy.setAttribute('aria-disabled', 'true');
    buy.style.opacity = '0.5';
    buy.style.pointerEvents = 'none';
  }

  document.getElementById('gateAvg').addEventListener('click', () => {
    // Picking "average" must actually mean average — a returning visitor may
    // have personalized spending saved from a previous session.
    currentSpending = { ...DEFAULT_SPENDING };
    isPersonalized = false;
    setSpendingInputs(DEFAULT_SPENDING);
    const label = document.querySelector('.default-profile-label');
    if (label) label.innerHTML = '<span class="profile-dot default"></span> Ranked by average American spending';
    renderCards();
    track('spending_average');
    completeGateChoice('avg');
  });
  document.getElementById('gateMine').addEventListener('click', () => {
    track('spending_own_start');
    gatePending = true;
    gateEl().hidden = true;             // step aside; blur stays on behind the drawer
    openPersonalizeDrawer();
  });
  buy.addEventListener('click', () => track('checkout_click'));
  document.getElementById('gateLicenseGo').addEventListener('click', activateLicense);
  document.getElementById('gateLicense').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') activateLicense();
  });
  document.getElementById('gateLater').addEventListener('click', hideGate);

  // Every visit lands on the spending-basis chooser. Saved custom spending
  // still prefills the drawer when they pick "enter my spending" again.
  // Coming back from checkout skips straight to the key step.
  if (postCheckout) {
    showPostCheckoutState();
    showGate('pay');
    setTimeout(() => document.getElementById('gateLicense').focus(), 50);
  } else {
    showGate('choice');
  }
}

// ---- INIT ----
async function init() {
  try {
    const res = await fetch('data/cards.json?v=' + Date.now());
    const data = await res.json();
    allCards = data.cards;
    document.querySelectorAll('[data-card-count]').forEach(el => { el.textContent = rankableCards().length; });
    pointsValuations = data.pointsValuations;
    transferValuations = { ...data.pointsValuations };
    bindEvents();
    bindFive24();
    bindApplyTracking();
    restoreSavedSpending();
    renderCards();
    await autoUnlockFromUrl();   // post-checkout redirect unlocks before the gate shows
    initGate();
  } catch (err) {
    document.getElementById('cardList').innerHTML = `
      <div class="loading-state">
        <p>Error loading card data. Make sure you're running this from a local server or just opening the file directly.</p>
      </div>
    `;
    console.error('Failed to load cards.json:', err);
  }
}

/* ---------- Apply-click tracking (GA4) ---------- */
function bindApplyTracking() {
  document.addEventListener('click', (e) => {
    const link = e.target.closest('.apply-link, .btn-apply-card');
    if (!link) return;

    const cardId = link.dataset.cardId || 'unknown';
    const cardName = link.dataset.cardName || 'unknown';
    const cardIssuer = link.dataset.cardIssuer || 'unknown';
    const location = link.dataset.applyLocation || 'unknown';

    // Fire GA4 custom event + standard outbound event
    if (typeof gtag === 'function') {
      gtag('event', 'apply_click', {
        card_id: cardId,
        card_name: cardName,
        card_issuer: cardIssuer,
        apply_location: location,
        link_url: link.href,
      });
    }
  }, true); // useCapture: true so we run before onclick stopPropagation
}

document.addEventListener('DOMContentLoaded', init);
