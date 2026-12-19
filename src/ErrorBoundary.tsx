import React from 'react';
import { Text, View } from 'react-native';
import { Button, ui } from './components';
import { m } from './mobile';
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean; revision: number }> {
  state = { failed: false, revision: 0 };
  static getDerivedStateFromError() { return { failed: true }; }
  // Deliberately do not log error payloads: they may include private content.
  render() {
    if (this.state.failed) return <View style={[m.root, m.empty]}><Text style={m.headline}>Let’s take a breath.</Text><Text style={[ui.body, { textAlign: 'center' }]}>Lay couldn’t display this screen. Restarting the preview clears its temporary session. No content was sent to a server.</Text><Button label="Restart local preview" onPress={() => this.setState(state => ({ failed: false, revision: state.revision + 1 }))} /></View>;
    return <React.Fragment key={this.state.revision}>{this.props.children}</React.Fragment>;
  }
}
