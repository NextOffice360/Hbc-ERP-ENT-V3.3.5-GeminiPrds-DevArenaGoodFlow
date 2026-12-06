/** Pakistan city → province lookup for data-aware forms (RAW-16 §10). Extend via Power Panel → Master data (province list) when a city is unknown. */
export const PROVINCES = ['Punjab', 'Sindh', 'Khyber Pakhtunkhwa', 'Balochistan', 'Islamabad Capital Territory', 'Azad Kashmir', 'Gilgit-Baltistan'] as const
export type Province = (typeof PROVINCES)[number]
const MAP: Record<string, Province> = {
  lahore: 'Punjab', faisalabad: 'Punjab', rawalpindi: 'Punjab', gujranwala: 'Punjab', multan: 'Punjab', sialkot: 'Punjab', bahawalpur: 'Punjab', sargodha: 'Punjab', sheikhupura: 'Punjab', jhang: 'Punjab', gujrat: 'Punjab', kasur: 'Punjab', okara: 'Punjab', sahiwal: 'Punjab', 'rahim yar khan': 'Punjab', 'dera ghazi khan': 'Punjab', 'd.g. khan': 'Punjab', wah: 'Punjab', 'wah cantt': 'Punjab', chiniot: 'Punjab', kamoke: 'Punjab', hafizabad: 'Punjab', 'mandi bahauddin': 'Punjab', jhelum: 'Punjab', khanewal: 'Punjab', vehari: 'Punjab', muzaffargarh: 'Punjab', attock: 'Punjab', chakwal: 'Punjab', mianwali: 'Punjab', bhakkar: 'Punjab', layyah: 'Punjab', lodhran: 'Punjab', pakpattan: 'Punjab', narowal: 'Punjab', 'toba tek singh': 'Punjab', 'nankana sahib': 'Punjab', khushab: 'Punjab', bahawalnagar: 'Punjab', rajanpur: 'Punjab', 'burewala': 'Punjab', 'daska': 'Punjab', 'gojra': 'Punjab', 'kot addu': 'Punjab', 'murree': 'Punjab', 'taxila': 'Punjab',
  karachi: 'Sindh', hyderabad: 'Sindh', sukkur: 'Sindh', larkana: 'Sindh', nawabshah: 'Sindh', 'mirpur khas': 'Sindh', mirpurkhas: 'Sindh', jacobabad: 'Sindh', shikarpur: 'Sindh', khairpur: 'Sindh', dadu: 'Sindh', thatta: 'Sindh', badin: 'Sindh', tando: 'Sindh', 'tando adam': 'Sindh', 'tando allahyar': 'Sindh', ghotki: 'Sindh', sanghar: 'Sindh', umerkot: 'Sindh', kotri: 'Sindh', jamshoro: 'Sindh',
  peshawar: 'Khyber Pakhtunkhwa', mardan: 'Khyber Pakhtunkhwa', mingora: 'Khyber Pakhtunkhwa', swat: 'Khyber Pakhtunkhwa', kohat: 'Khyber Pakhtunkhwa', abbottabad: 'Khyber Pakhtunkhwa', 'dera ismail khan': 'Khyber Pakhtunkhwa', 'd.i. khan': 'Khyber Pakhtunkhwa', mansehra: 'Khyber Pakhtunkhwa', swabi: 'Khyber Pakhtunkhwa', nowshera: 'Khyber Pakhtunkhwa', charsadda: 'Khyber Pakhtunkhwa', bannu: 'Khyber Pakhtunkhwa', haripur: 'Khyber Pakhtunkhwa', chitral: 'Khyber Pakhtunkhwa', timergara: 'Khyber Pakhtunkhwa', hangu: 'Khyber Pakhtunkhwa', karak: 'Khyber Pakhtunkhwa',
  quetta: 'Balochistan', gwadar: 'Balochistan', turbat: 'Balochistan', khuzdar: 'Balochistan', hub: 'Balochistan', chaman: 'Balochistan', sibi: 'Balochistan', zhob: 'Balochistan', loralai: 'Balochistan', 'dera murad jamali': 'Balochistan', 'dera allah yar': 'Balochistan',
  islamabad: 'Islamabad Capital Territory',
  muzaffarabad: 'Azad Kashmir', mirpur: 'Azad Kashmir', 'mirpur ajk': 'Azad Kashmir', kotli: 'Azad Kashmir', bhimber: 'Azad Kashmir', rawalakot: 'Azad Kashmir', bagh: 'Azad Kashmir',
  gilgit: 'Gilgit-Baltistan', skardu: 'Gilgit-Baltistan', hunza: 'Gilgit-Baltistan', chilas: 'Gilgit-Baltistan', ghizer: 'Gilgit-Baltistan',
}
export function provinceOf(city: string | undefined | null): Province | undefined {
  if (!city) return undefined
  const k = city.trim().toLowerCase().replace(/\s+/g, ' ')
  if (MAP[k]) return MAP[k]
  const first = k.split(/[,(/-]/)[0]!.trim()
  if (MAP[first]) return MAP[first]
  for (const [name, prov] of Object.entries(MAP)) if (k.startsWith(name + ' ') || k.endsWith(' ' + name)) return prov
  return undefined
}
