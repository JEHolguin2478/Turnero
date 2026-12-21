package com.supermarketcontrol;

import java.io.IOException;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;

public final class ProductRepository {
    private final String jdbcUrl;

    public ProductRepository() throws IOException {
        Path databaseDirectory = Path.of(System.getProperty("user.home"), ".supermarket-control");
        Files.createDirectories(databaseDirectory);
        jdbcUrl = "jdbc:sqlite:" + databaseDirectory.resolve("products.db");
    }

    public void initialize() throws SQLException {
        String createTable = """
                CREATE TABLE IF NOT EXISTS products (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL,
                    category TEXT NOT NULL,
                    price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
                    quantity INTEGER NOT NULL CHECK (quantity >= 0),
                    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                )
                """;

        try (Connection connection = DriverManager.getConnection(jdbcUrl);
             Statement statement = connection.createStatement()) {
            statement.execute(createTable);
        }
    }

    public void save(Product product) throws SQLException {
        String insert = """
                INSERT INTO products (name, category, price_cents, quantity)
                VALUES (?, ?, ?, ?)
                """;

        try (Connection connection = DriverManager.getConnection(jdbcUrl);
             PreparedStatement statement = connection.prepareStatement(insert)) {
            statement.setString(1, product.name());
            statement.setString(2, product.category());
            statement.setLong(3, product.price().movePointRight(2).longValueExact());
            statement.setInt(4, product.quantity());
            statement.executeUpdate();
        }
    }

    public List<Product> findAll() throws SQLException {
        String query = """
                SELECT name, category, price_cents, quantity
                FROM products
                ORDER BY id DESC
                """;
        List<Product> products = new ArrayList<>();

        try (Connection connection = DriverManager.getConnection(jdbcUrl);
             Statement statement = connection.createStatement();
             ResultSet resultSet = statement.executeQuery(query)) {
            while (resultSet.next()) {
                products.add(new Product(
                        resultSet.getString("name"),
                        resultSet.getString("category"),
                        BigDecimal.valueOf(resultSet.getLong("price_cents"), 2),
                        resultSet.getInt("quantity")
                ));
            }
        }

        return products;
    }
}
