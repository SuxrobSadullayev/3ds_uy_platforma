import type uz from '../uz/avm'

const messages: typeof uz = {
  title: 'AI price valuation',
  subtitle: 'Enter the property details — we estimate its market value from similar properties on the platform.',
  form: {
    type: 'Property type',
    region: 'Region',
    district: 'District',
    districtHint: 'Type a district name or pick from the list',
    area: 'Area, m²',
    rooms: 'Rooms',
    floor: 'Floor',
    totalFloors: 'Floors in building',
    yearBuilt: 'Year built',
    optional: 'optional',
    submit: 'Estimate',
    choose: 'Choose',
  },
  result: {
    title: 'Estimated market value',
    range: 'Range: {low} — {high}',
    perM2: 'Per m²: {value}',
    confidence: 'Confidence: {value}%',
    confidenceHigh: 'High confidence',
    confidenceMedium: 'Medium confidence',
    confidenceLow: 'Low confidence',
    sample: 'Based on {n} comparable properties',
    comparables: 'Comparable properties',
    noData: 'Not enough data to estimate',
    noDataText:
      'We found fewer than 3 comparable properties of this type in the area. We never make up a price — try other parameters or contact a realtor.',
    disclaimer:
      'This is the output of an automated model (comparable sales + regression), not an official appraisal. Contact a licensed appraiser for a precise value.',
    rateLimited: 'Too many requests. Please try again later.',
  },
  notes: {
    scope_region: 'Little data in the district — compared across the region',
    scope_national: 'Little data in the region — compared nationwide',
    outliers_removed: 'Extreme listings were excluded',
    ridge_blended: 'Cross-checked with a regression model',
    ridge_rejected: 'Regression result differed too much and was ignored',
    floor_adjusted: 'First/top floor adjustment applied',
    age_adjusted: 'Building age adjustment applied',
  },
  property: {
    title: 'AI valuation',
    fair: 'Price is in line with the market',
    above: 'Price is {p}% above market value',
    below: 'Price is {p}% below market value',
  },
}

export default messages
