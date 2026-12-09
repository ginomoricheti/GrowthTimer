import "./CreateProjectPopup.css"
import { useEffect, useState } from 'react';
import { Dialog } from '@headlessui/react';
import { toast } from 'react-toastify';
import { getErrorMessage } from '@/shared/utils/errors';
import { useCategories, useProjects } from '@/shared/context/AppDataContext';
import ProjectFields, { DEFAULT_PROJECT_COLOR } from '../ProjectFields/ProjectFields';
import AnchoredPanel from '@/shared/ui/AnchoredPanel';

const CreateProjectPopup = ({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) => {
  const { createProject } = useProjects();
  const { categories } = useCategories();

  const [name, setName] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<number>(0);
  const [color, setColor] = useState(DEFAULT_PROJECT_COLOR);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setName('');
      setSelectedCategoryId(categories.length > 0 ? categories[0].id : 0);
      setColor(DEFAULT_PROJECT_COLOR);
    }
  }, [isOpen, categories]);

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      await createProject({
        name,
        idCategory: selectedCategoryId,
        color,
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
        <AnchoredPanel className="relative bg-[#2e2e2e] text-white p-6 rounded-2xl shadow-lg w-full max-w-md space-y-6">
          <Dialog.Title className="text-xl font-semibold">Create Project</Dialog.Title>

          <ProjectFields
            name={name}
            categoryId={selectedCategoryId}
            color={color}
            categories={categories}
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
              className="px-4 py-2 bg-white rounded text-white cursor-pointer hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-white"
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
