import { render, screen, fireEvent } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AuthProvider } from '../context/AuthContext.jsx';
import App from '../App.jsx';

function renderApp() {
  return render(
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </MotionConfig>
  );
}

describe('Gatherly LandingPage', () => {
  it('renders brand name and hero headline', () => {
    renderApp();
    expect(screen.getAllByText('Gatherly').length).toBeGreaterThan(0);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      /Where great events come together/i
    );
  });

  it('filters sample events when a category tab is clicked', () => {
    renderApp();
    expect(screen.getByText('Practical Design Systems Workshop')).toBeInTheDocument();
    expect(screen.getByText('Pacific Founders & Operators Evening')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Workshop' }));
    expect(screen.getByText('Practical Design Systems Workshop')).toBeInTheDocument();
    expect(screen.queryByText('Pacific Founders & Operators Evening')).not.toBeInTheDocument();
  });
});
