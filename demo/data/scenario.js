/* Check-in+ · scenario
 * The ONE source for the fictional patient, clinic and sample record.
 * The prototype, mockups, process book and case study all read from this.
 * Everything here is fictional. Nothing is connected to a real record.
 */
window.CHECKIN = window.CHECKIN || {};

CHECKIN.scenario = {
  clinic: {
    name: 'Riverbend Family Medicine',
    short: 'Riverbend',
  },
  visit: {
    type: 'Annual visit',
    day: 'Thu, Dec 17',
    time: '9:30 AM',
    clinician: 'Dr. Ana Ortiz',
    lastVisit: 'Jun 3',
    submitTime: '9:27 AM',   // shown on "Checked in"
    privacyTime: '9:24 AM',  // shown when the privacy notice is acknowledged
  },
  patient: {
    first: 'Shruthi',
    last: 'Jainav',
  },

  /* What the participant is told before they start: the intro page, and the "Patient scenario"
   * link in the top bar, which reopens it at any time (12/17). */
  role: {
    title: 'Meet Shruthi Jainav',
    lead: 'For this demo, imagine you’re Shruthi, a patient checking in for an upcoming appointment at Riverbend Family Medicine.',
    apptLabel: 'Your appointment',
    appt: 'Annual visit with Dr. Ana Ortiz',
    changedLabel: 'A few things have changed since your last visit',
    changes: [
      ['pulse', 'Your hand tremors have been getting worse.'],
      ['user', 'Your daughter, Molene Jainav, is now your emergency contact.'],
      ['pill', 'There are some updates to your medications.'],
    ],
    howLabel: 'How to try Check-in+',
    how: 'Complete the check-in as if you were Shruthi. You can confirm information, make changes, or say you’re not sure.',
    anytime: 'There’s no need to memorize these details. You can view your patient scenario at any time.',
    cta: 'Continue to check-in options',
    fine: 'This is a fictional patient scenario. Please don’t enter real medical information.',
    link: 'Patient scenario',
    dialogTitle: 'Your patient scenario',
    close: 'Back to check-in',
  },

  /* The sample record: what the clinic already has from the Jun 3 visit.
   * Each field: label, value on record (null = not answered), optional `half` for two-column rows.
   */
  record: {
    personal: {
      legalFirst:  { label: 'Legal first name', value: 'Shruthi', half: true },
      legalLast:   { label: 'Legal last name', value: 'Jainav', half: true },
      dob:         { label: 'Date of birth', value: 'Mar 14, 1967', half: true },
      sex:         { label: 'Sex assigned at birth', value: 'Female', half: true },
      language:    { label: 'Preferred language', value: 'English', half: true },
      interpreter: { label: 'Interpreter needed', value: 'No', half: true },
      preferred:   { label: 'Preferred name', value: null, optional: true },
    },
    contact: {
      address:   { label: 'Home address', value: '418 Alder Street, Riverbend, OR 97401' },
      phone:     { label: 'Mobile phone', value: '(541) 555-0142', half: true },
      email:     { label: 'Email', value: null, half: true, optional: true },
      ecName:    { label: 'Emergency contact', value: 'Sam Jainav' },
      ecRel:     { label: 'Relationship', value: 'Spouse', half: true },
      ecPhone:   { label: 'Their phone', value: '(541) 555-0187', half: true },
    },
    insurance: {
      company:     { label: 'Insurance company', value: 'Northwind Health', half: true },
      plan:        { label: 'Plan', value: 'Choice PPO', half: true },
      memberId:    { label: 'Member ID', value: 'NWH 4482 1937 06', half: true },
      policyholder:{ label: 'Policyholder', value: 'Shruthi Jainav (you)', half: true },
      group:       { label: 'Group number', value: 'NW-20418' },
    },
    reason: {
      visitType: { label: 'Visit type', value: 'Annual physical', source: 'booking' },
      inWords:   { label: 'Reason, in your words', value: null },
      symptom1:  { label: 'Symptom', value: null },
      symptom2:  { label: 'Symptom', value: null },
      onset:     { label: 'When it started', value: null },
    },
    symptoms: {
      symptom1: { label: 'Symptom', value: null, hidden: true },   // filled from Reason for visit
      symptom2: { label: 'Symptom', value: null, hidden: true },
      onset:    { label: 'When it started', value: null, hidden: true },
      daily:   { label: 'Effect on daily life', value: null },
      falls:   { label: 'Falls in the past year', value: null },
      mood:    { label: 'Mood in the past 2 weeks', value: null },
    },
    history: {
      cond1:    { label: 'Condition', value: 'Type 2 diabetes', half: true },
      cond2:    { label: 'Condition', value: 'Essential tremor', half: true },
      cond3:    { label: 'Condition', value: 'High blood pressure' },
      surgery:  { label: 'Surgery', value: null },
      hospital: { label: 'Hospital stays', value: null },
    },
    allergies: {
      other:      { label: 'Other allergies (medicine, latex or tape, metal, food)', value: null },
      penicillin: { label: 'On your record', value: 'Penicillin, causes hives' },
    },
    meds: {
      lisinopril:  { label: 'On your record', value: 'Lisinopril 10 mg, once a day', half: true },
      metformin:   { label: 'On your record', value: 'Metformin 500 mg, twice a day', half: true },
      propranolol: { label: 'On your record', value: 'Propranolol 20 mg, twice a day' },
      vitaminD:    { label: 'New', value: null, hidden: true },
      ibuprofen:   { label: 'New', value: null, hidden: true },
    },
    family: {
      mother:   { label: 'Mother', value: null, half: true },
      father:   { label: 'Father', value: null, half: true },
      tobacco:  { label: 'Tobacco', value: null },
      alcohol:  { label: 'Alcohol', value: null },
      siblings: { label: 'Brothers or sisters', value: null },
    },
    consents: {
      privacy:    { label: 'Notice of privacy practices', value: null },
      treatment:  { label: 'Consent to treatment', value: null },
      financial:  { label: 'Financial responsibility', value: null },
      release:    { label: 'Release of health information', value: null },
      directive:  { label: 'Advance directive', value: null },
      behavioral: { label: 'Behavioral health sharing (optional)', value: null, optional: true },
    },
  },
};
