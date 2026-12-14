import { faCodeBranch } from '@fortawesome/free-solid-svg-icons';
import { faGithub, faReddit } from '@fortawesome/free-brands-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { openUrl } from '@tauri-apps/plugin-opener';
import { toast } from 'react-toastify';
import { getErrorMessage } from '@/shared/utils/errors';
import styles from './AboutLinks.module.css';

const LINKS = [
  { label: 'Project page on GitHub', icon: faCodeBranch, url: 'https://github.com/ginomoricheti/GrowthTimer' },
  { label: 'Author on GitHub', icon: faGithub, url: 'https://github.com/ginomoricheti' },
  { label: 'Author on Reddit', icon: faReddit, url: 'https://www.reddit.com/user/Thought_Trick/' },
];

const openLink = async (url: string) => {
  try {
    await openUrl(url);
  } catch (error) {
    toast.error(`The link could not be opened: ${getErrorMessage(error)}`);
  }
};

/** Where the project lives and who makes it. */
const AboutLinks = () => (
  <ul className={styles.links}>
    {LINKS.map(({ label, icon, url }) => (
      <li key={url}>
        <button type="button" className={styles.link} onClick={() => void openLink(url)}>
          <FontAwesomeIcon icon={icon} fixedWidth />
          <span>{label}</span>
        </button>
      </li>
    ))}
  </ul>
);

export default AboutLinks;
