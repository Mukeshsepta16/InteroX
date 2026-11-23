import 'package:flutter/material.dart';
import '../core/api_client.dart';
import '../core/theme.dart';

class PortfolioGalleryScreen extends StatelessWidget {
  const PortfolioGalleryScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Completed Projects & Inspirations')),
      body: FutureBuilder(
        future: apiClient.dio.get('/portfolio'),
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const Center(child: CircularProgressIndicator());
          }
          final raw = snapshot.data?.data;
          final rawData = raw is Map ? raw['data'] : null;
          final items = (rawData is Map ? (rawData['items'] ?? []) : (rawData ?? [])) as List<dynamic>;
          if (items.isEmpty) {
            return const Center(
              child: Padding(
                padding: EdgeInsets.all(24),
                child: Text(
                  'Completed company projects will appear here once published by InterioX Studio.',
                  textAlign: TextAlign.center,
                  style: TextStyle(color: InterioXColors.neutralGrey),
                ),
              ),
            );
          }
          return ListView.builder(
            padding: const EdgeInsets.all(16),
            itemCount: items.length,
            itemBuilder: (_, i) {
              final item = items[i];
              return Card(
                color: InterioXColors.surfaceWhite,
                margin: const EdgeInsets.only(bottom: 14),
                clipBehavior: Clip.antiAlias,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (((item['afterImageUrls'] as List?) ?? const []).isNotEmpty)
                      Image.network(
                        ApiConfig.mediaUrl((item['afterImageUrls'] as List).first as String?),
                        height: 190,
                        width: double.infinity,
                        fit: BoxFit.cover,
                        errorBuilder: (_, __, ___) => const SizedBox(height: 60, child: Center(child: Icon(Icons.image_not_supported_outlined))),
                      ),
                    ListTile(
                      title: Text(item['title'] ?? 'Completed Residence', style: const TextStyle(fontWeight: FontWeight.bold)),
                      subtitle: Text([
                        item['roomType'],
                        item['designStyle'],
                        item['location'],
                        if (item['duration'] != null) item['duration'],
                        if (item['budget'] != null) '₹${item['budget']}',
                      ].where((e) => e != null && '$e'.isNotEmpty).join(' • ')),
                      trailing: const Chip(label: Text('Verified Project')),
                    ),
                    if ((item['customerFeedback'] as String?)?.isNotEmpty == true)
                      Padding(
                        padding: const EdgeInsets.fromLTRB(16, 0, 16, 14),
                        child: Text('“${item['customerFeedback']}”', style: const TextStyle(fontStyle: FontStyle.italic, color: InterioXColors.neutralGrey)),
                      ),
                  ],
                ),
              );
            },
          );
        },
      ),
    );
  }
}
