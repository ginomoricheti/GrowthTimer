import { useEffect, useId, useState } from 'react';
import { Dialog } from '@headlessui/react';
import { toast } from 'react-toastify';
import { getErrorMessage } from '@/shared/utils/errors';
import { useCategories, useIntelligenceCatalog, useProjects } from '@/shared/context/AppDataContext';
import type { IntelligenceWeight, ProjectGet } from '@/shared/types';
import { defaultsFor, sameWeights } from '@/features/intelligences/weights';
import ProjectFields, { DEFAULT_PROJECT_COLOR } from '../ProjectFields/ProjectFields';
import AnchoredPanel from '@/shared/ui/AnchoredPanel';

type EditProjectPopupProps = { isOpen: boolean; onClose: () => void };

/** The fields of one project. Keyed by project, so switching starts from that project's values. */
const EditProjectForm = ({ project, onClose }: { project: ProjectGet; onClose: () => void }) => {
  const { updateProject, setProjectArchived } = useProjects();
  const { categories } = useCategories();
  const { intelligences: catalog, categoryDefaults } = useIntelligenceCatalog();

  const [name, setName] = useState(project.name);
  const [categoryId, setCategoryId] = useState(project.idCategory);
  const [color, setColor] = useState(project.color ?? DEFAULT_PROJECT_COLOR);
  const [weights, setWeights] = useState<IntelligenceWeight[]>(project.intelligences ?? []);
  const [submitting, setSubmitting] = useState(false);

  const weightsChanged = !sameWeights(weights, project.intelligences ?? []);
  const categoryName = categories.find((category) => category.id === categoryId)?.name;

  const changed =
    weightsChanged ||
    name.trim() !== project.name ||
    categoryId !== project.idCategory ||
    color.toLowerCase() !== (project.color ?? DEFAULT_PROJECT_COLOR).toLowerCase();

  /** Runs a change, keeping the dialog open (with what was typed) if it fails. */
  const run = async (action: () => Promise<void>, success: string) => {
    setSubmitting(true);
    try {
      await action();
      toast.success(success);
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <ProjectFields
        name={name}
        categoryId={categoryId}
        color={color}
        categories={categories}
        intelligences={{
          catalog,
          value: weights,
          suggested: defaultsFor(categoryDefaults, categoryId),
          suggestedLabel: categoryName,
          onChange: setWeights,
        }}
        disabled={submitting}
        onNameChange={setName}
        onCategoryChange={setCategoryId}
        onColorChange={setColor}
      />

      <div className="flex flex-wrap justify-end gap-3 mt-4">
        <button className="px-4 py-2 bg-gray-600 rounded text-white hover:bg-gray-500" onClick={onClose}>
          Cancel
        </button>
        <button
          className="px-4 py-2 bg-gray-600 rounded text-white hover:bg-gray-500 disabled:opacity-50"
          disabled={submitting}
          title={
            project.archived
              ? 'Show this project again when logging work'
              : 'Hide it from the pickers; its history is kept'
          }
          onClick={() =>
            void run(
              () => setProjectArchived(project.id, !project.archived),
              project.archived ? 'Project restored.' : 'Project archived.'
            )
          }
        >
          {project.archived ? 'Unarchive' : 'Archive'}
        </button>
        <button
          className="px-4 py-2 bg-white rounded text-gray-900 font-medium cursor-pointer hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-white"
          disabled={!name.trim() || !changed || submitting}
          onClick={() =>
            void run(() => updateProject({
                id: project.id,
                name,
                idCategory: categoryId,
                color,
                // Left out when untouched, so the backend keeps what the project has.
                intelligences: weightsChanged ? weights : undefined,
              }), 'Project updated.')
          }
        >
          Save
        </button>
      </div>
    </>
  );
};

const EditProjectPopup = ({ isOpen, onClose }: EditProjectPopupProps) => {
  const { projects } = useProjects();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selectId = useId();

  useEffect(() => {
    if (!isOpen) setSelectedId(null);
  }, [isOpen]);

  const selected = projects.find((project) => project.id === selectedId) ?? projects[0] ?? null;

  return (
    <Dialog open={isOpen} onClose={onClose} className="relative z-50">
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" />
      <div className="fixed inset-0 flex items-center justify-center p-4">
        <AnchoredPanel className="relative bg-[#2e2e2e] text-white p-6 rounded-2xl shadow-lg w-full max-w-md max-h-[90vh] overflow-y-auto space-y-6">
          <Dialog.Title className="text-xl font-semibold">Edit Project</Dialog.Title>

          {selected ? (
            <>
              <div>
                <label htmlFor={selectId} className="block mb-1 text-sm font-medium text-white">
                  Project
                </label>
                <select
                  id={selectId}
                  value={selected.id}
                  onChange={(e) => setSelectedId(Number(e.target.value))}
                  className="w-full rounded p-2 bg-gray-700 text-white focus:outline-none focus:ring-2 focus:ring-gray-300"
                >
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.archived ? `${project.name} (archived)` : project.name}
                    </option>
                  ))}
                </select>
              </div>

              <EditProjectForm key={selected.id} project={selected} onClose={onClose} />
            </>
          ) : (
            <>
              <p className="text-sm text-gray-300">There are no projects to edit yet.</p>
              <div className="flex justify-end">
                <button className="px-4 py-2 bg-gray-600 rounded text-white hover:bg-gray-500" onClick={onClose}>
                  Close
                </button>
              </div>
            </>
          )}
        </AnchoredPanel>
      </div>
    </Dialog>
  );
};

export default EditProjectPopup;
