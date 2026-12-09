import "./CreateProjectPopup.css"
import { useEffect, useState } from 'react';
import { Dialog } from '@headlessui/react';
import { toast } from 'react-toastify';
import { getErrorMessage } from '@/shared/utils/errors';
import { useCategories, useIntelligenceCatalog, useProjects } from '@/shared/context/AppDataContext';
import ProjectFields, { DEFAULT_PROJECT_COLOR } from '../ProjectFields/ProjectFields';
import { defaultsFor } from '@/features/intelligences/weights';
import type { IntelligenceWeight } from '@/shared/types';
import AnchoredPanel from '@/shared/ui/AnchoredPanel';

const CreateProjectPopup = ({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) => {
  const { createProject } = useProjects();
  const { categories } = useCategories();
  const { intelligences: catalog, categoryDefaults } = useIntelligenceCatalog();

  const [name, setName] = useState('');
  // Until the user picks one, the first category applies (it may load after the dialog mounts).
  const [pickedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const selectedCategoryId = pickedCategoryId ?? categories[0]?.id ?? 0;
  const [color, setColor] = useState(DEFAULT_PROJECT_COLOR);
  // Null until the user edits them: then the category's defaults apply and follow the category.
  const [customWeights, setCustomWeights] = useState<IntelligenceWeight[] | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const suggested = defaultsFor(categoryDefaults, selectedCategoryId);
  const weights = customWeights ?? suggested;
  const categoryName = categories.find((category) => category.id === selectedCategoryId)?.name;

  useEffect(() => {
    if (!isOpen) {
      setName('');
      setSelectedCategoryId(null);
      setColor(DEFAULT_PROJECT_COLOR);
      setCustomWeights(null);
    }
  }, [isOpen]);

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      await createProject({
        name,
        idCategory: selectedCategoryId,
        color,
        intelligences: weights.length > 0 ? weights : undefined,
      });
      onClose();
    } catch (error) {
      // Keep the dialog open so nothing the user typed is lost.
      toast.error(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onClose={onClose} className="relative z-50">
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" />
      <div className="fixed inset-0 flex items-center justify-center p-4">
        <AnchoredPanel className="relative bg-[#2e2e2e] text-white p-6 rounded-2xl shadow-lg w-full max-w-md max-h-[90vh] overflow-y-auto space-y-6">
          <Dialog.Title className="text-xl font-semibold">Create Project</Dialog.Title>

          <ProjectFields
            name={name}
            categoryId={selectedCategoryId}
            color={color}
            categories={categories}
            intelligences={{
              catalog,
              value: weights,
              suggested,
              suggestedLabel: categoryName,
              onChange: setCustomWeights,
            }}
            disabled={submitting}
            onNameChange={setName}
            onCategoryChange={setSelectedCategoryId}
            onColorChange={setColor}
          />

          <div className="flex justify-end gap-4 mt-4">
            <button
              className="px-4 py-2 bg-gray-600 rounded text-white hover:bg-gray-500"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              className="px-4 py-2 bg-white rounded text-gray-900 font-medium cursor-pointer hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-white"
              disabled={!name.trim() || !selectedCategoryId || submitting}
              onClick={handleConfirm}
            >
              Confirm
            </button>
          </div>
        </AnchoredPanel>
      </div>
    </Dialog>
  );
};

export default CreateProjectPopup;
