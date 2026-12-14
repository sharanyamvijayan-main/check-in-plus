/* Check-in+ · medicine list (SAMPLE for the prototype)
 *
 * Patients pick medicines from this list instead of typing them out:
 * no spelling mistakes, no free-text doses, fewer keystrokes.
 *
 * This is a small illustrative subset with common U.S. forms and strengths.
 * It is NOT a clinical reference. A real system would load names, dose forms
 * and strengths from RxNorm (U.S. National Library of Medicine), which the
 * clinic's record system already uses, and keep it updated.
 */
window.CHECKIN = window.CHECKIN || {};

CHECKIN.medications = {
  note: 'Sample list for this prototype',
  often: ['Once a day', 'Twice a day', 'Three times a day', 'Every morning', 'At bedtime', 'When needed'],
  since: ['This week', 'About 2 weeks ago', 'About a month ago', 'A few months ago', 'Not sure'],
  drugs: [
    { id: 'acetaminophen', name: 'Acetaminophen', aka: ['Tylenol'], forms: { Tablet: ['325 mg', '500 mg'], Liquid: ['160 mg per 5 mL'] } },
    { id: 'albuterol', name: 'Albuterol', aka: ['ProAir', 'Ventolin'], forms: { Inhaler: ['90 mcg per puff'] } },
    { id: 'amlodipine', name: 'Amlodipine', aka: ['Norvasc'], forms: { Tablet: ['2.5 mg', '5 mg', '10 mg'] } },
    { id: 'amoxicillin', name: 'Amoxicillin', aka: ['Amoxil'], forms: { Capsule: ['250 mg', '500 mg'], Tablet: ['500 mg', '875 mg'] } },
    { id: 'aspirin', name: 'Aspirin', aka: ['Bayer'], forms: { Tablet: ['81 mg', '325 mg'] } },
    { id: 'atorvastatin', name: 'Atorvastatin', aka: ['Lipitor'], forms: { Tablet: ['10 mg', '20 mg', '40 mg', '80 mg'] } },
    { id: 'fishoil', name: 'Fish oil', aka: ['Omega-3'], forms: { Softgel: ['1,000 mg'] } },
    { id: 'furosemide', name: 'Furosemide', aka: ['Lasix'], forms: { Tablet: ['20 mg', '40 mg', '80 mg'] } },
    { id: 'gabapentin', name: 'Gabapentin', aka: ['Neurontin'], forms: { Capsule: ['100 mg', '300 mg', '400 mg'], Tablet: ['600 mg', '800 mg'] } },
    { id: 'hctz', name: 'Hydrochlorothiazide', aka: ['HCTZ'], forms: { Tablet: ['25 mg', '50 mg'], Capsule: ['12.5 mg'] } },
    { id: 'ibuprofen', name: 'Ibuprofen', aka: ['Advil', 'Motrin'], forms: { Tablet: ['200 mg', '400 mg', '600 mg', '800 mg'], Capsule: ['200 mg'], Liquid: ['100 mg per 5 mL'] } },
    { id: 'levothyroxine', name: 'Levothyroxine', aka: ['Synthroid'], forms: { Tablet: ['25 mcg', '50 mcg', '75 mcg', '88 mcg', '100 mcg', '112 mcg', '125 mcg', '150 mcg'] } },
    { id: 'lisinopril', name: 'Lisinopril', aka: ['Zestril', 'Prinivil'], forms: { Tablet: ['2.5 mg', '5 mg', '10 mg', '20 mg', '30 mg', '40 mg'] } },
    { id: 'losartan', name: 'Losartan', aka: ['Cozaar'], forms: { Tablet: ['25 mg', '50 mg', '100 mg'] } },
    { id: 'melatonin', name: 'Melatonin', aka: [], forms: { Tablet: ['3 mg', '5 mg', '10 mg'] } },
    { id: 'metformin', name: 'Metformin', aka: ['Glucophage'], forms: { Tablet: ['500 mg', '850 mg', '1,000 mg'] } },
    { id: 'metoprolol', name: 'Metoprolol', aka: ['Lopressor'], forms: { Tablet: ['25 mg', '50 mg', '100 mg'] } },
    { id: 'multivitamin', name: 'Multivitamin', aka: [], forms: { Tablet: ['1 tablet'] } },
    { id: 'omeprazole', name: 'Omeprazole', aka: ['Prilosec'], forms: { Capsule: ['10 mg', '20 mg', '40 mg'] } },
    { id: 'prednisone', name: 'Prednisone', aka: [], forms: { Tablet: ['1 mg', '5 mg', '10 mg', '20 mg', '50 mg'] } },
    { id: 'propranolol', name: 'Propranolol', aka: ['Inderal'], forms: { Tablet: ['10 mg', '20 mg', '40 mg', '60 mg', '80 mg'], 'Extended-release capsule': ['60 mg', '80 mg', '120 mg', '160 mg'] } },
    { id: 'sertraline', name: 'Sertraline', aka: ['Zoloft'], forms: { Tablet: ['25 mg', '50 mg', '100 mg'] } },
    { id: 'simvastatin', name: 'Simvastatin', aka: ['Zocor'], forms: { Tablet: ['5 mg', '10 mg', '20 mg', '40 mg'] } },
    { id: 'vitamind', name: 'Vitamin D3', aka: ['Vitamin D', 'Cholecalciferol'], forms: { Softgel: ['400 units', '1,000 units', '2,000 units', '5,000 units'], Tablet: ['1,000 units', '2,000 units'] } },
  ],
};
