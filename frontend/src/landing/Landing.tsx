import Faq from './Faq';
import Features from './Features';
import Footer from './Footer';
import Install from './Install';
import Journey from './Journey';
import Nav from './Nav';
import Showcase from './Showcase';
import Statement from './Statement';
import Steps from './Steps';
import YourData from './YourData';

const Landing = () => (
  <>
    <a className="skip-link" href="#features">
      Skip to the content
    </a>
    <Nav />
    <main>
      <Journey />
      <Showcase />
      <Features />
      <Statement />
      <Steps />
      <YourData />
      <Install />
      <Faq />
    </main>
    <Footer />
  </>
);

export default Landing;
