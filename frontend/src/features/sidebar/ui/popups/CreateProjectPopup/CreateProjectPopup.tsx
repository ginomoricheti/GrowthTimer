import { useEffect, useState } from 'react';
import { Dialog } from '@headlessui/react';
import { faLayerGroup } from '@fortawesome/free-solid-svg-icons';
import DialogHeader from '@/shared/ui/DialogHeader';
import { toast } from 'react-toastify';
import { getErrorMessage } from '@/shared/utils/errors';
import { useCategories, useIntelligenceCatalog, useProjects } from '@/shared/context/AppDataContext';
import ProjectFields, { DEFAULT_PROJECT_COLOR } from '../ProjectFields/ProjectFields';
import { defaultsFor } from '@/features/intelligences/weights';
import type { IntelligenceWeight } from '@/shared/types';
import AnchoredPanel from '@/shared/ui/AnchoredPanel';
import dialog from '@/shared/ui/dialog.module.css';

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
      <div className={dialog.overlay} />
      <div className={dialog.wrap}>
        <AnchoredPanel className={`${dialog.panel} ${dialog.scroll}`}>
          <DialogHeader icon={faLayerGroup} title="Create Project" />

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

          <div className={dialog.actions}>
            <button
              className={dialog.btn}
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              className={`${dialog.btn} ${dialog.primary}`}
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
