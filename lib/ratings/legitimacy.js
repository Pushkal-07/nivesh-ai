/**
 * Rating Three — Offer Legitimacy.
 *
 * Can the organisation and its claims be verified? Deterministic JavaScript.
 *
 * There is NO live official-registry connection in this stage, so the status
 * can never be "Verified details" — that is reserved for a future stage where
 * an authoritative external verification service actually returns a match.
 */

export const LEGITIMACY_STATUSES = [
  'Verified details',
  'Partially verified',
  'Unverified',
  'Conflicting information',
  'Warning signs detected',
];

const STATUS_EXPLANATIONS = {
  'Verified details': 'An authoritative external check confirmed the details.',
  'Partially verified': 'Some details were confirmed by an authoritative external check.',
  Unverified:
    'We have not independently verified this company’s registration. In this stage, Nivesh.ai does not connect to official registries, so no registration or identity claim can be confirmed.',
  'Conflicting information':
    'The organisation details in this message do not appear to match each other, so they need to be checked before anything is trusted.',
  'Warning signs detected':
    'The message makes identity or registration claims that are commonly misused. Treat them as unverified and check them independently.',
};

function hasCategory(warnings, category) {
  return warnings.some((warning) => warning.category === category);
}

export function assessLegitimacy({ extracted = {}, warnings = [], conflicts = [] } = {}) {
  const checked = ['The offer itself — its exact wording and claims'];
  const notChecked = [
    'The organisation’s official registration',
    'The organisation’s real identity',
    'Whether the payment details are genuine',
  ];

  // A registration claim on its own is unverified, not a warning sign; only
  // strong impersonation-style warnings raise the status.
  const identityWarnings = warnings.filter(
    (warning) => warning.category === 'identity_registration' && warning.severity === 'high',
  );

  let status = 'Unverified';
  if (Array.isArray(conflicts) && conflicts.length > 0) {
    status = 'Conflicting information';
  } else if (identityWarnings.length > 0) {
    status = 'Warning signs detected';
  }

  if (extracted.registrationClaim) {
    notChecked.push(
      'The registration claim (“' +
        extracted.registrationClaim.slice(0, 120) +
        '”) — claimed by the sender, not checked by us',
    );
  }
  if (extracted.providerName) {
    checked.push(`The provider name given (“${extracted.providerName.slice(0, 120)}”) — noted, not verified`);
  } else {
    notChecked.push('The provider’s name — it was not stated');
  }

  return {
    status,
    checked,
    notChecked,
    explanation: STATUS_EXPLANATIONS[status],
    // Never claim verification in this stage.
    independentlyVerified: false,
  };
}
