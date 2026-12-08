// Append after privately loading the C++ reference and renaming its main.
int main() {
    static_assert(atomic<uint64_t>::is_always_lock_free);
    constexpr int count = 100000;
    for (size_t capacity : {1, 3, 64, 1023}) {
        SpscRing<int> queue(capacity);
        bool fifo = true;
        std::thread producer([&] {
            for (int i = 0; i < count; ++i)
                while (!queue.push(i)) std::this_thread::yield();
        });
        std::thread consumer([&] {
            for (int i = 0; i < count; ++i) {
                optional<int> value;
                while (!(value = queue.pop())) std::this_thread::yield();
                fifo &= *value == i;
            }
        });
        producer.join();
        consumer.join();
        check("native SPSC FIFO", fifo, true);
        check("native SPSC drain", queue.size(), size_t{0});
    }
    return fails;
}
