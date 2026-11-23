import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../core/api_client.dart';
import '../core/theme.dart';

class InspirationScreen extends StatefulWidget {
  const InspirationScreen({super.key});

  @override
  State<InspirationScreen> createState() => _InspirationScreenState();
}

class _InspirationScreenState extends State<InspirationScreen> {
  List<dynamic> _refs = [];
  bool _loading = false;
  String _selectedCategory = 'All';

  static const _categories = ['All', 'Bedroom', 'Living Room', 'Kitchen', 'Bathroom', 'Office', 'Kids Room'];

  // Fallback inspirations when API returns empty
  static const _fallbackInspirations = [
    {
      '_id': 'i1',
      'title': 'Modern Minimalist Bedroom',
      'style': 'Minimalist',
      'roomType': 'Bedroom',
      'imageUrl': 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=600',
      'description': 'Clean lines, neutral palette, functional design.',
    },
    {
      '_id': 'i2',
      'title': 'Scandinavian Living Room',
      'style': 'Scandinavian',
      'roomType': 'Living Room',
      'imageUrl': 'https://images.unsplash.com/photo-1484101403633-562f891dc89a?w=600',
      'description': 'Light, airy and cosy Scandi-inspired living area.',
    },
    {
      '_id': 'i3',
      'title': 'Luxury Modular Kitchen',
      'style': 'Contemporary',
      'roomType': 'Kitchen',
      'imageUrl': 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=600',
      'description': 'High-gloss cabinets with granite countertops.',
    },
    {
      '_id': 'i4',
      'title': 'Industrial Style Study',
      'style': 'Industrial',
      'roomType': 'Office',
      'imageUrl': 'https://images.unsplash.com/photo-1593642632559-0c6d3fc62b89?w=600',
      'description': 'Raw materials meet productivity-focused design.',
    },
    {
      '_id': 'i5',
      'title': 'Boho Kids Room',
      'style': 'Bohemian',
      'roomType': 'Kids Room',
      'imageUrl': 'https://images.unsplash.com/photo-1555116168-25e9eed08e59?w=600',
      'description': 'Colourful, playful and creative kids space.',
    },
    {
      '_id': 'i6',
      'title': 'Spa-Inspired Bathroom',
      'style': 'Luxe',
      'roomType': 'Bathroom',
      'imageUrl': 'https://images.unsplash.com/photo-1552321554-5fefe8c9ef14?w=600',
      'description': 'Transform your bathroom into a relaxing spa retreat.',
    },
  ];

  @override
  void initState() {
    super.initState();
    _fetchRefs();
  }

  Future<void> _fetchRefs() async {
    setState(() => _loading = true);
    try {
      final res = await apiClient.dio.get('/design-references');
      final data = res.data['data'] as List? ?? [];
      setState(() => _refs = data.isNotEmpty ? data : _fallbackInspirations);
    } catch (_) {
      setState(() => _refs = _fallbackInspirations);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  List<dynamic> get _filtered {
    if (_selectedCategory == 'All') return _refs;
    return _refs.where((r) => (r['roomType'] ?? '') == _selectedCategory).toList();
  }

  void _designLikeThis(Map<String, dynamic> ref) {
    context.go('/ai-studio', extra: {'style': ref['style'], 'referenceImageUrl': ref['imageUrl']});
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: InterioXColors.warmIvory,
      body: SafeArea(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Header
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 20, 20, 0),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Inspiration Gallery',
                          style: TextStyle(fontSize: 22, fontWeight: FontWeight.bold, color: InterioXColors.charcoal),
                        ),
                        const Text('Explore design ideas for your home', style: TextStyle(color: InterioXColors.neutralGrey, fontSize: 13)),
                      ],
                    ),
                  ),
                  IconButton(
                    onPressed: _fetchRefs,
                    icon: const Icon(Icons.refresh, color: InterioXColors.mutedGold),
                  ),
                ],
              ),
            ),

            // Category filter
            const SizedBox(height: 14),
            SizedBox(
              height: 38,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.symmetric(horizontal: 20),
                itemCount: _categories.length,
                separatorBuilder: (_, __) => const SizedBox(width: 8),
                itemBuilder: (_, i) {
                  final cat = _categories[i];
                  final selected = _selectedCategory == cat;
                  return GestureDetector(
                    onTap: () => setState(() => _selectedCategory = cat),
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                      decoration: BoxDecoration(
                        color: selected ? InterioXColors.charcoal : InterioXColors.surfaceWhite,
                        borderRadius: BorderRadius.circular(20),
                        border: Border.all(color: selected ? InterioXColors.charcoal : Colors.black12),
                      ),
                      child: Text(
                        cat,
                        style: TextStyle(
                          color: selected ? InterioXColors.mutedGold : InterioXColors.charcoal,
                          fontWeight: selected ? FontWeight.bold : FontWeight.normal,
                          fontSize: 13,
                        ),
                      ),
                    ),
                  );
                },
              ),
            ),
            const SizedBox(height: 14),

            // Grid
            Expanded(
              child: _loading
                  ? const Center(child: CircularProgressIndicator(color: InterioXColors.mutedGold))
                  : RefreshIndicator(
                      color: InterioXColors.mutedGold,
                      onRefresh: _fetchRefs,
                      child: GridView.builder(
                        padding: const EdgeInsets.fromLTRB(16, 0, 16, 32),
                        gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                          crossAxisCount: 2,
                          crossAxisSpacing: 12,
                          mainAxisSpacing: 12,
                          childAspectRatio: 0.72,
                        ),
                        itemCount: _filtered.length,
                        itemBuilder: (context, i) {
                          final ref = _filtered[i] as Map<String, dynamic>;
                          return _InspirationCard(ref: ref, onDesignLikeThis: () => _designLikeThis(ref));
                        },
                      ),
                    ),
            ),
          ],
        ),
      ),
    );
  }
}

class _InspirationCard extends StatelessWidget {
  final Map<String, dynamic> ref;
  final VoidCallback onDesignLikeThis;

  const _InspirationCard({required this.ref, required this.onDesignLikeThis});

  @override
  Widget build(BuildContext context) {
    final imageUrl = ref['imageUrl'] as String? ?? ref['thumbnailUrl'] as String? ?? '';

    return GestureDetector(
      onTap: () => _showDetail(context),
      child: Container(
        decoration: BoxDecoration(
          color: InterioXColors.surfaceWhite,
          borderRadius: BorderRadius.circular(16),
          boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.07), blurRadius: 10, offset: const Offset(0, 3))],
        ),
        clipBehavior: Clip.antiAlias,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: imageUrl.isNotEmpty
                  ? CachedNetworkImage(
                      imageUrl: imageUrl,
                      fit: BoxFit.cover,
                      width: double.infinity,
                      placeholder: (_, __) => Container(color: InterioXColors.warmIvory),
                      errorWidget: (_, __, ___) => Container(
                        color: InterioXColors.mutedGold.withValues(alpha: 0.1),
                        child: const Icon(Icons.image_not_supported_outlined, color: InterioXColors.mutedGold),
                      ),
                    )
                  : Container(color: InterioXColors.warmIvory, child: const Icon(Icons.design_services, color: InterioXColors.mutedGold, size: 40)),
            ),
            Padding(
              padding: const EdgeInsets.all(10),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    ref['title'] as String? ?? 'Design Idea',
                    style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: InterioXColors.charcoal),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 2),
                  Text(
                    ref['style'] as String? ?? '',
                    style: const TextStyle(fontSize: 11, color: InterioXColors.neutralGrey),
                  ),
                  const SizedBox(height: 8),
                  SizedBox(
                    width: double.infinity,
                    child: GestureDetector(
                      onTap: onDesignLikeThis,
                      child: Container(
                        padding: const EdgeInsets.symmetric(vertical: 6),
                        decoration: BoxDecoration(
                          color: InterioXColors.charcoal,
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: const Text(
                          'Design Like This',
                          textAlign: TextAlign.center,
                          style: TextStyle(color: InterioXColors.mutedGold, fontSize: 10, fontWeight: FontWeight.bold),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _showDetail(BuildContext context) {
    final imageUrl = ref['imageUrl'] as String? ?? ref['thumbnailUrl'] as String? ?? '';
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => DraggableScrollableSheet(
        initialChildSize: 0.85,
        maxChildSize: 0.95,
        minChildSize: 0.5,
        builder: (_, ctrl) => Container(
          decoration: const BoxDecoration(
            color: InterioXColors.surfaceWhite,
            borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
          ),
          child: ListView(
            controller: ctrl,
            children: [
              if (imageUrl.isNotEmpty)
                CachedNetworkImage(imageUrl: imageUrl, fit: BoxFit.cover, height: 280),
              Padding(
                padding: const EdgeInsets.all(20),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(ref['title'] as String? ?? '', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold)),
                    const SizedBox(height: 6),
                    Row(children: [
                      _chip(ref['style'] as String? ?? ''),
                      const SizedBox(width: 8),
                      _chip(ref['roomType'] as String? ?? ''),
                    ]),
                    const SizedBox(height: 12),
                    Text(ref['description'] as String? ?? '', style: const TextStyle(color: InterioXColors.neutralGrey, height: 1.6)),
                    const SizedBox(height: 20),
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton.icon(
                        onPressed: () {
                          Navigator.pop(context);
                          context.go('/ai-studio', extra: {'style': ref['style'], 'referenceImageUrl': ref['imageUrl']});
                        },
                        icon: const Icon(Icons.auto_awesome),
                        label: const Text('Design Like This For My Room'),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: InterioXColors.charcoal,
                          foregroundColor: InterioXColors.mutedGold,
                          padding: const EdgeInsets.symmetric(vertical: 14),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _chip(String label) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
        decoration: BoxDecoration(
          color: InterioXColors.mutedGold.withValues(alpha: 0.12),
          borderRadius: BorderRadius.circular(20),
        ),
        child: Text(label, style: const TextStyle(fontSize: 12, color: InterioXColors.charcoal)),
      );
}

