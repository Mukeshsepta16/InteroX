import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../core/api_client.dart';
import '../core/theme.dart';
import '../providers/auth_provider.dart';
import '../widgets/ix_button.dart';

/// My account: profile details, saved house addresses, shortcuts and sign-out.
class CustomerProfileScreen extends ConsumerStatefulWidget {
  const CustomerProfileScreen({super.key});

  @override
  ConsumerState<CustomerProfileScreen> createState() => _CustomerProfileScreenState();
}

class _CustomerProfileScreenState extends ConsumerState<CustomerProfileScreen> {
  final _nameCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  String _email = '';
  List<Map<String, dynamic>> _addresses = [];
  bool _loading = true;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _phoneCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final res = await apiClient.dio.get('/auth/me');
      final d = res.data['data'] as Map<String, dynamic>;
      _nameCtrl.text = (d['name'] ?? '') as String;
      _phoneCtrl.text = (d['phone'] ?? '') as String;
      _email = (d['email'] ?? '') as String;
      _addresses = ((d['addresses'] as List?) ?? [])
          .map((a) => Map<String, dynamic>.from(a as Map))
          .toList();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(apiError(e, 'Could not load your profile.'))));
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _save() async {
    setState(() => _saving = true);
    try {
      await apiClient.dio.patch('/auth/me', data: {
        'name': _nameCtrl.text.trim(),
        'phone': _phoneCtrl.text.trim(),
        'addresses': _addresses
            .map((a) => {
                  'label': a['label'],
                  'line1': a['line1'],
                  'city': a['city'],
                  'pincode': a['pincode'],
                })
            .toList(),
      });
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Profile saved'), backgroundColor: Colors.green));
      }
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(apiError(e))));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _addAddress() async {
    final label = TextEditingController(text: 'Home');
    final line1 = TextEditingController();
    final city = TextEditingController();
    final pin = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Add house address'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(controller: label, decoration: const InputDecoration(labelText: 'Label (Home, Office…)')),
              TextField(controller: line1, decoration: const InputDecoration(labelText: 'Address')),
              TextField(controller: city, decoration: const InputDecoration(labelText: 'City')),
              TextField(controller: pin, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Pincode')),
            ],
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          TextButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Add')),
        ],
      ),
    );
    if (ok == true && line1.text.trim().isNotEmpty) {
      setState(() => _addresses.add({
            'label': label.text.trim().isEmpty ? 'Home' : label.text.trim(),
            'line1': line1.text.trim(),
            'city': city.text.trim(),
            'pincode': pin.text.trim(),
          }));
      await _save();
    }
    label.dispose();
    line1.dispose();
    city.dispose();
    pin.dispose();
  }

  Future<void> _signOut() async {
    await ref.read(authProvider.notifier).logout();
    if (mounted) context.go('/login');
  }

  Widget _shortcut(IconData icon, String label, String route) {
    return ListTile(
      leading: Icon(icon, color: InterioXColors.mutedGold),
      title: Text(label),
      trailing: const Icon(Icons.chevron_right),
      onTap: () => context.go(route),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: InterioXColors.warmIvory,
      appBar: AppBar(title: const Text('My Account')),
      body: _loading
          ? const Center(child: CircularProgressIndicator(color: InterioXColors.mutedGold))
          : ListView(
              padding: const EdgeInsets.all(20),
              children: [
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(color: InterioXColors.surfaceWhite, borderRadius: BorderRadius.circular(16)),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(_email, style: const TextStyle(color: InterioXColors.neutralGrey)),
                      const SizedBox(height: 12),
                      TextField(controller: _nameCtrl, decoration: const InputDecoration(labelText: 'Full name')),
                      const SizedBox(height: 10),
                      TextField(controller: _phoneCtrl, keyboardType: TextInputType.phone, decoration: const InputDecoration(labelText: 'Phone')),
                      const SizedBox(height: 14),
                      IxButton(label: 'Save Profile', isLoading: _saving, onPressed: _save, width: double.infinity),
                    ],
                  ),
                ),
                const SizedBox(height: 20),
                Row(
                  children: [
                    const Expanded(
                      child: Text('My Addresses', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: InterioXColors.charcoal)),
                    ),
                    TextButton.icon(onPressed: _addAddress, icon: const Icon(Icons.add), label: const Text('Add')),
                  ],
                ),
                if (_addresses.isEmpty)
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 8),
                    child: Text('No saved addresses yet.', style: TextStyle(color: InterioXColors.neutralGrey)),
                  ),
                ..._addresses.asMap().entries.map((e) => Card(
                      color: InterioXColors.surfaceWhite,
                      child: ListTile(
                        leading: const Icon(Icons.home_outlined),
                        title: Text('${e.value['label'] ?? 'Home'}'),
                        subtitle: Text([e.value['line1'], e.value['city'], e.value['pincode']]
                            .where((x) => x != null && '$x'.isNotEmpty)
                            .join(', ')),
                        trailing: IconButton(
                          icon: const Icon(Icons.delete_outline),
                          onPressed: () async {
                            setState(() => _addresses.removeAt(e.key));
                            await _save();
                          },
                        ),
                      ),
                    )),
                const SizedBox(height: 12),
                Container(
                  decoration: BoxDecoration(color: InterioXColors.surfaceWhite, borderRadius: BorderRadius.circular(16)),
                  child: Column(
                    children: [
                      _shortcut(Icons.folder_open, 'My Projects', '/projects'),
                      _shortcut(Icons.receipt_long_outlined, 'Quotations', '/quotations'),
                      _shortcut(Icons.lightbulb_outline, 'Inspirations & saved ideas', '/inspirations'),
                      _shortcut(Icons.support_agent, 'Help & Support', '/support'),
                    ],
                  ),
                ),
                const SizedBox(height: 24),
                IxButton.outlined(label: 'Sign Out', icon: Icons.logout, width: double.infinity, onPressed: _signOut),
              ],
            ),
    );
  }
}
