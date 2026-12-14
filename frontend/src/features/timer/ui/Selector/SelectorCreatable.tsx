import { useState, useEffect, useId, useMemo } from 'react';
import CreatableSelect from 'react-select/creatable';
import dialog from '@/shared/ui/dialog.module.css';
import Select, { type ActionMeta, type Props, type SingleValue, type StylesConfig } from 'react-select';

export type OptionType = {
  value: number;
  label: string;
  color?: string;
};

type SelectorCreatableProps<T> = {
  label: string;
  items: T[];
  valueId?: number;
  onChange: (selectedId: number, createdLabel?: string) => void;
  /** Should keep the same identity between renders (define it outside the component). */
  mapItem: (item: T) => OptionType;
  creatable?: boolean;
  isDisabled?: boolean;
};

const FOCUS_RING = '0 0 0 3px color-mix(in srgb, var(--accent) 20%, transparent)';

/** The dropdown wears the same look as the dialog fields, and its list the same as the bubbles. */
const customStyles: StylesConfig<OptionType, false> = {
  control: (base, { isFocused, isDisabled }) => ({
    ...base,
    minHeight: 42,
    backgroundColor: 'var(--bg)',
    borderColor: isFocused ? 'var(--accent)' : 'var(--border)',
    borderRadius: 12,
    boxShadow: isFocused ? FOCUS_RING : 'none',
    opacity: isDisabled ? 0.5 : 1,
    cursor: 'pointer',
    ':hover': { borderColor: isFocused ? 'var(--accent)' : 'var(--text-muted)' },
  }),
  valueContainer: (base) => ({ ...base, padding: '2px 4px 2px 12px' }),
  singleValue: (base) => ({ ...base, color: 'var(--text)' }),
  // The field already shows the focus ring; the app-wide input ring must not draw a second one inside it.
  input: (base) => ({ ...base, color: 'var(--text)', 'input:focus': { boxShadow: 'none' } }),
  placeholder: (base) => ({ ...base, color: 'var(--text-muted)' }),
  indicatorSeparator: () => ({ display: 'none' }),
  dropdownIndicator: (base) => ({ ...base, padding: '8px 10px', color: 'var(--text-muted)', ':hover': { color: 'var(--text)' } }),
  clearIndicator: (base) => ({ ...base, padding: 8, color: 'var(--text-muted)', ':hover': { color: 'var(--text)' } }),
  menu: (base) => ({
    ...base,
    marginTop: 6,
    padding: 4,
    overflow: 'hidden',
    backgroundColor: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: 14,
    boxShadow: '0 12px 32px rgb(0 0 0 / 0.18)',
    zIndex: 9999,
  }),
  menuList: (base) => ({ ...base, padding: 0 }),
  menuPortal: (base) => ({ ...base, zIndex: 9999 }),
  noOptionsMessage: (base) => ({ ...base, color: 'var(--text-muted)' }),
  option: (base, { isFocused, isSelected }) => ({
    ...base,
    padding: '9px 12px',
    borderRadius: 10,
    cursor: 'pointer',
    backgroundColor: isSelected ? 'var(--control)' : isFocused ? 'var(--surface-2)' : 'transparent',
    color: isSelected ? 'var(--on-control)' : 'var(--text)',
    ':active': { backgroundColor: isSelected ? 'var(--control)' : 'var(--surface-2)' },
  }),
};

/** A project's colour, as a dot before its name. */
const formatOption = ({ label, color }: OptionType) =>
  color ? (
    <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ width: 10, height: 10, borderRadius: '50%', background: color, flex: 'none' }} aria-hidden="true" />
      {label}
    </span>
  ) : (
    label
  );

function SelectorCreatable<T>({
  label,
  items,
  valueId,
  onChange,
  mapItem,
  creatable = true,
  isDisabled = false,
}: SelectorCreatableProps<T>) {
  const inputId = useId();
  const options: OptionType[] = useMemo(() => items.map(mapItem), [items, mapItem]);

  const [selectedOption, setSelectedOption] = useState<OptionType | null>(
    () => options.find(opt => opt.value === valueId) || null
  );

  useEffect(() => {
    setSelectedOption(options.find(opt => opt.value === valueId) || null);
  }, [options, valueId]);

  useEffect(() => {
    if (selectedOption) {
      const exists = options.find(opt => opt.value === selectedOption.value);
      if (!exists) {
        setSelectedOption(null);
        onChange(0);
      }
    }
  }, [options, selectedOption, onChange]);

  const handleChange = (newValue: SingleValue<OptionType>, actionMeta: ActionMeta<OptionType>) => {
    if (!newValue) {
      setSelectedOption(null);
      onChange(0);
      return;
    }

    setSelectedOption(newValue);

    if (creatable && actionMeta.action === 'create-option') {
      onChange(-1, newValue.label);
    } else {
      onChange(newValue.value);
    }
  };

  const selectProps: Props<OptionType, false> = {
    isDisabled,
    isClearable: true,
    options,
    value: selectedOption,
    onChange: handleChange,
    styles: customStyles,
    menuPortalTarget: document.body,
    inputId,
    formatOptionLabel: formatOption,
  };

  return (
    <div>
      <label htmlFor={inputId} className={dialog.label}>{label}</label>
      {creatable ? (
        <CreatableSelect {...selectProps} placeholder={`Select or create ${label.toLowerCase()}`} />
      ) : (
        <Select {...selectProps} placeholder={`Select ${label.toLowerCase()}`} />
      )}
    </div>
  );
}

export default SelectorCreatable;
