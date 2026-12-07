import { sectionLabel, type Section } from './facultyApi'

type SectionPickerProps = {
  id: string
  sections: Section[]
  value: number | null
  onChange: (sectionId: number) => void
  placeholder?: string
}

// Lab 12: a dropdown of the signed-in faculty member's own sections,
// shared by the roster, grading, and GPA summary cards. Lab 13: the Admin
// Page passes every section and its own placeholder text.
function SectionPicker({ id, sections, value, onChange, placeholder = 'Choose one of your sections' }: SectionPickerProps) {
  return (
    <>
      <label htmlFor={id}>Section</label>
      <select id={id} value={value ?? ''} onChange={(event) => onChange(Number(event.target.value))}>
        <option value="" disabled>{placeholder}</option>
        {sections.map((section) => (
          <option key={section.id} value={section.id}>{sectionLabel(section)}</option>
        ))}
      </select>
    </>
  )
}

export default SectionPicker
