import { Field, NumberInput } from '@/components/primitives'
import { PROVINCE_LABELS } from '@/services/policies'
export { Field, NumberInput }
export const PROVINCE = Object.entries(PROVINCE_LABELS).map(([value, label]) => ({ value, label }))
