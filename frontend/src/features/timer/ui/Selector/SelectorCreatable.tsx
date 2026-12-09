import { useState, useEffect, useMemo } from 'react';
import CreatableSelect from 'react-select/creatable';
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

const customStyles: StylesConfig<OptionType, false> = {
  control: (base) => ({ ...base, backgroundColor: 'var(--surface-2)', color: 'var(--text)', borderColor: 'var(--border)' }),
  singleValue: (base) => ({ ...base, color: 'var(--text)' }),
  menu: (base) => ({ ...base, backgroundColor: 'var(--surface)', border: '1px solid var(--border)', zIndex: 9999 }),
  menuPortal: (base) => ({ ...base, zIndex: 9999 }),
  option: (base, { isFocused }) => ({
    ...base,
    backgroundColor: isFocused ? 'var(--surface-2)' : 'var(--surface)',
    color: 'var(--text)',
  }),
};

function SelectorCreatable<T>({
  label,
  items,
  valueId,
  onChange,
  mapItem,
  creatable = true,
  isDisabled = false,
}: SelectorCreatableProps<T>) {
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
  };

  return (
    <div>
      <label className="block mb-1 text-sm font-medium text-white">{label}</label>
      {creatable ? (
        <CreatableSelect {...selectProps} placeholder={`Select or create ${label.toLowerCase()}`} />
      ) : (
        <Select {...selectProps} placeholder={`Select ${label.toLowerCase()}`} />
      )}
    </div>
  );
}

export default SelectorCreatable;
