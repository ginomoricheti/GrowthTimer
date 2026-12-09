import { useId } from 'react';
import type { CategoryGet, Intelligence, IntelligenceWeight } from '@/shared/types';
import IntelligenceWeights from '@/features/intelligences/ui/IntelligenceWeights/IntelligenceWeights';

export const DEFAULT_PROJECT_COLOR = '#3b82f6';

const PRESET_COLORS = [
  '#3b82f6', '#ef4444', '#10b981', '#f59e0b',
  '#8b5cf6', '#f97316', '#ec4899', '#06b6d4',
  '#84cc16', '#6366f1', '#eab308', '#14b8a6',
];

export type ProjectIntelligencesField = {
  catalog: Intelligence[];
  value: IntelligenceWeight[];
  suggested: IntelligenceWeight[];
  suggestedLabel?: string;
  onChange: (next: IntelligenceWeight[]) => void;
};

type ProjectFieldsProps = {
  name: string;
  categoryId: number;
  color: string;
  categories: CategoryGet[];
  intelligences?: ProjectIntelligencesField;
  disabled?: boolean;
  onNameChange: (name: string) => void;
  onCategoryChange: (categoryId: number) => void;
  onColorChange: (color: string) => void;
};

/** What a project is made of (name, category, intelligences, colour); shared by the create and edit dialogs. */
const ProjectFields = ({
  name,
  categoryId,
  color,
  categories,
  intelligences,
  disabled = false,
  onNameChange,
  onCategoryChange,
  onColorChange,
}: ProjectFieldsProps) => {
  const id = useId();

  return (
    <>
      <div>
        <label htmlFor={`${id}-name`} className="block mb-1 text-sm font-medium text-white">
          Project Name
        </label>
        <input
          id={`${id}-name`}
          type="text"
          value={name}
          disabled={disabled}
          onChange={(e) => onNameChange(e.target.value)}
          placeholder="Enter project name..."
          className="w-full rounded p-2 bg-gray-700 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-300"
        />
      </div>

      <div>
        <label htmlFor={`${id}-category`} className="block mb-1 text-sm font-medium text-white">
          Category
        </label>
        <select
          id={`${id}-category`}
          value={categoryId}
          disabled={disabled}
          onChange={(e) => onCategoryChange(Number(e.target.value))}
          className="w-full rounded p-2 bg-gray-700 text-white focus:outline-none focus:ring-2 focus:ring-gray-300"
        >
          {categories.map((category) => (
            <option key={category.id} value={category.id} className="bg-gray-700 text-white">
              {category.name}
            </option>
          ))}
        </select>
      </div>

      {intelligences && (
        <IntelligenceWeights
          catalog={intelligences.catalog}
          value={intelligences.value}
          suggested={intelligences.suggested}
          suggestedLabel={intelligences.suggestedLabel}
          disabled={disabled}
          onChange={intelligences.onChange}
        />
      )}

      <div>
        <label htmlFor={`${id}-color`} className="block mb-2 text-sm font-medium text-white">
          Project Color (for the graph section)
        </label>
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <input
              id={`${id}-color`}
              type="color"
              value={color}
              disabled={disabled}
              onChange={(e) => onColorChange(e.target.value)}
              className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer"
            />
            <span className="text-sm text-gray-300">Custom color: {color}</span>
          </div>
          <div className="grid grid-cols-6 gap-2">
            {PRESET_COLORS.map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={disabled}
                onClick={() => onColorChange(preset)}
                className={`w-8 h-8 p-0 rounded-full border-2 transition-all hover:scale-110 appearance-none outline-none ${
                  color === preset ? 'border-white shadow-lg scale-110' : 'border-gray-600 hover:border-gray-400'
                }`}
                style={{ backgroundColor: preset }}
                title={preset}
                aria-label={`Use color ${preset}`}
                aria-pressed={color === preset}
              />
            ))}
          </div>
        </div>
      </div>
    </>
  );
};

export default ProjectFields;
