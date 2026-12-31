import { Component } from 'react';
import EmptyState from '../EmptyState/EmptyState';

/** Shows a message with a retry button instead of a blank page. Give it a key to reset it on navigation. */
class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <EmptyState
        icon="🥀"
        title="This page could not be loaded"
        message={error.isApiError ? error.message : 'Something went wrong. Please try again.'}
        actionText="Try again"
        onAction={() => this.setState({ error: null })}
      />
    );
  }
}

export default ErrorBoundary;
